-- ═══════════════════════════════════════════════════════════════════════════
--  Liquidación de ruta (PBI-14) y pedido entregado desde la ruta (DEF-18)
--
--  cerrar_ruta() reemplaza a la función heredada liquidar_ruta (DEF-21), que
--  leía checkpoints y checkpoint_pagos, tablas que la app no llena. Lee
--  ruta_paradas y pagos (ADR-03), exige todas las paradas marcadas y deja una
--  sola liquidación por ruta, que no se sobrescribe.
--  Idempotente: se puede aplicar más de una vez.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.liquidaciones_ruta
    ADD COLUMN IF NOT EXISTS efectivo_recibido   numeric(12,2),
    ADD COLUMN IF NOT EXISTS diferencia_efectivo numeric(12,2),
    ADD COLUMN IF NOT EXISTS adherencia_pct      numeric(5,2);

-- Solo cerrar_ruta() escribe liquidaciones: sin escritura directa por la API.
DROP POLICY IF EXISTS liquidaciones_modify_opt ON public.liquidaciones_ruta;

-- ─── marcar_parada(): además deja el pedido como entregado (DEF-18) ─────────
CREATE OR REPLACE FUNCTION public.marcar_parada(
    p_parada_id  bigint,
    p_estado     text,
    p_motivo     text    DEFAULT NULL,
    p_monto      numeric DEFAULT NULL,
    p_metodo     text    DEFAULT NULL,
    p_referencia text    DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_estado_actual text;
    v_estado_ruta   text;
    v_estado_pedido text;
    v_pedido_id     bigint;
    v_cliente_id    bigint;
    v_saldo         numeric;
    v_motivo        text := NULLIF(btrim(p_motivo), '');
    v_referencia    text := NULLIF(btrim(p_referencia), '');
BEGIN
    SELECT rp.estado, rd.estado, rp.pedido_id
      INTO v_estado_actual, v_estado_ruta, v_pedido_id
      FROM ruta_paradas rp
      JOIN rutas_diarias rd ON rd.id = rp.ruta_id
      JOIN choferes ch      ON ch.id = rd.chofer_id
     WHERE rp.id = p_parada_id
       AND ch.usuario_id = auth.uid()
       FOR UPDATE OF rp;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La parada no existe o no pertenece a tu ruta.'
            USING ERRCODE = '42501';
    END IF;

    IF p_estado IS NULL OR p_estado NOT IN ('entregado', 'fallido') THEN
        RAISE EXCEPTION 'Estado no válido: debe ser entregado o fallido.';
    END IF;

    IF v_estado_ruta = 'cancelada' THEN
        RAISE EXCEPTION 'La ruta fue cancelada; no se pueden marcar sus paradas.';
    END IF;

    IF v_estado_actual <> 'pendiente' THEN
        RAISE EXCEPTION 'Esta parada ya fue marcada como %; no se puede cambiar.',
            CASE v_estado_actual WHEN 'entregado' THEN 'entregada' ELSE 'no entregada' END;
    END IF;

    IF p_estado = 'fallido' THEN
        IF p_monto IS NOT NULL THEN
            RAISE EXCEPTION 'Una entrega fallida no registra cobro.';
        END IF;
        IF v_motivo IS NULL THEN
            RAISE EXCEPTION 'Indica el motivo por el que no se pudo entregar.';
        END IF;
        IF char_length(v_motivo) > 200 THEN
            RAISE EXCEPTION 'El motivo no puede superar 200 caracteres.';
        END IF;
    ELSE
        -- FOR UPDATE: ni una anulación ni un pago de oficina simultáneos pueden
        -- cruzarse con la entrega.
        SELECT p.saldo, p.cliente_id, p.estado
          INTO v_saldo, v_cliente_id, v_estado_pedido
          FROM pedidos p
         WHERE p.id = v_pedido_id
           FOR UPDATE;

        IF v_estado_pedido = 'anulado' THEN
            RAISE EXCEPTION 'El pedido fue anulado por la oficina; márcalo como no entregado.';
        END IF;
    END IF;

    IF p_monto IS NOT NULL THEN
        IF p_monto <= 0 THEN
            RAISE EXCEPTION 'El monto debe ser mayor que 0.';
        END IF;
        IF p_metodo IS NULL OR p_metodo NOT IN ('efectivo', 'transferencia') THEN
            RAISE EXCEPTION 'Método de pago no válido.';
        END IF;
        IF p_metodo = 'transferencia' AND v_referencia IS NULL THEN
            RAISE EXCEPTION 'Indica la referencia de la transferencia.';
        END IF;
        IF char_length(v_referencia) > 100 THEN
            RAISE EXCEPTION 'La referencia no puede superar 100 caracteres.';
        END IF;
        IF p_monto > v_saldo THEN
            RAISE EXCEPTION 'El monto supera el saldo por cobrar ($%).',
                replace(to_char(GREATEST(v_saldo, 0), 'FM999,999,999,990'), ',', '.');
        END IF;
    END IF;

    UPDATE ruta_paradas
       SET estado       = p_estado,
           motivo_fallo = CASE WHEN p_estado = 'fallido' THEN v_motivo END,
           entregado_at = now()
     WHERE id = p_parada_id;

    IF p_estado = 'entregado' THEN
        UPDATE pedidos SET estado = 'entregado' WHERE id = v_pedido_id AND estado <> 'entregado';
    END IF;

    IF p_monto IS NOT NULL THEN
        INSERT INTO pagos (pedido_id, cliente_id, monto, metodo_pago, referencia, nota, creado_por, parada_id)
        VALUES (v_pedido_id, v_cliente_id, p_monto, p_metodo, v_referencia, 'Cobro en terreno', auth.uid(), p_parada_id);
    END IF;
END;
$$;

-- Entregas anteriores a esta migración: el pedido queda como entregado.
UPDATE public.pedidos p
   SET estado = 'entregado'
  FROM public.ruta_paradas rp
 WHERE rp.pedido_id = p.id
   AND rp.estado = 'entregado'
   AND p.estado = 'pendiente';

-- ─── cerrar_ruta(): liquidación (PBI-14) ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.cerrar_ruta(
    p_ruta_id           bigint,
    p_efectivo_recibido numeric,
    p_km_reales         numeric,
    p_litros            numeric,
    p_nota              text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ruta          rutas_diarias%ROWTYPE;
    v_pendientes    integer;
    v_exitosas      integer;
    v_fallidas      integer;
    v_inicio        timestamptz;
    v_fin           timestamptz;
    v_efectivo      numeric;
    v_transferencia numeric;
    v_adherencia    numeric;
    v_precio        numeric;
    v_diferencia    numeric;
    v_nota          text := NULLIF(btrim(p_nota), '');
    v_id            bigint;
BEGIN
    -- Mismos roles que la pantalla /rutas. coalesce: sin perfil se deniega.
    IF NOT coalesce(private.obtener_rol_usuario()::text IN ('admin', 'jefe_operaciones'), false) THEN
        RAISE EXCEPTION 'No tienes permiso para cerrar rutas.' USING ERRCODE = '42501';
    END IF;

    -- FOR UPDATE: dos cierres simultáneos se ponen en fila.
    SELECT * INTO v_ruta FROM rutas_diarias WHERE id = p_ruta_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La ruta no existe.';
    END IF;
    IF v_ruta.estado = 'completada' THEN
        RAISE EXCEPTION 'Esta ruta ya fue cerrada.';
    END IF;
    IF v_ruta.estado = 'cancelada' THEN
        RAISE EXCEPTION 'La ruta fue cancelada; no se puede cerrar.';
    END IF;

    SELECT count(*) FILTER (WHERE estado = 'pendiente'),
           count(*) FILTER (WHERE estado = 'entregado'),
           count(*) FILTER (WHERE estado = 'fallido'),
           min(entregado_at), max(entregado_at)
      INTO v_pendientes, v_exitosas, v_fallidas, v_inicio, v_fin
      FROM ruta_paradas WHERE ruta_id = p_ruta_id;

    IF v_exitosas + v_fallidas + v_pendientes = 0 THEN
        RAISE EXCEPTION 'La ruta no tiene paradas.';
    END IF;
    IF v_pendientes > 0 THEN
        RAISE EXCEPTION 'Quedan % parada(s) sin marcar; el chofer debe registrarlas antes del cierre.', v_pendientes;
    END IF;

    IF p_efectivo_recibido IS NULL OR p_efectivo_recibido < 0 OR p_efectivo_recibido > 99999999 THEN
        RAISE EXCEPTION 'El efectivo recibido no es válido.';
    END IF;
    IF p_km_reales IS NULL OR p_km_reales <= 0 OR p_km_reales > 2000 THEN
        RAISE EXCEPTION 'Los kilómetros reales deben ser mayores que 0 y hasta 2.000.';
    END IF;
    IF p_litros IS NULL OR p_litros <= 0 OR p_litros > 500 THEN
        RAISE EXCEPTION 'Los litros deben ser mayores que 0 y hasta 500.';
    END IF;
    IF char_length(v_nota) > 300 THEN
        RAISE EXCEPTION 'La observación no puede superar 300 caracteres.';
    END IF;

    SELECT coalesce(sum(pg.monto) FILTER (WHERE pg.metodo_pago = 'efectivo'), 0),
           coalesce(sum(pg.monto) FILTER (WHERE pg.metodo_pago = 'transferencia'), 0)
      INTO v_efectivo, v_transferencia
      FROM pagos pg JOIN ruta_paradas rp ON rp.id = pg.parada_id
     WHERE rp.ruta_id = p_ruta_id;

    v_diferencia := p_efectivo_recibido - v_efectivo;
    IF v_diferencia <> 0 AND v_nota IS NULL THEN
        RAISE EXCEPTION 'La caja no cuadra; escribe una observación que explique la diferencia.';
    END IF;

    -- SE-02: paradas marcadas después de la anterior del plan.
    SELECT round(100.0 * count(*) FILTER (WHERE previa IS NULL OR entregado_at >= previa) / count(*), 2)
      INTO v_adherencia
      FROM (SELECT entregado_at, lag(entregado_at) OVER (ORDER BY orden) AS previa
              FROM ruta_paradas WHERE ruta_id = p_ruta_id) s;

    -- Mismo precio con que se planificó; si la ruta no lo tiene, el parámetro.
    SELECT coalesce(v_ruta.precio_litro_referencia,
                    (SELECT ps.valor::numeric FROM parametros_sistema ps
                      WHERE ps.clave = 'precio_litro_diesel_clp' AND ps.valor ~ '^[0-9]+(\.[0-9]+)?$'))
      INTO v_precio;

    INSERT INTO liquidaciones_ruta (
        ruta_id, km_reales, bencina_real_lts, precio_litro_real, costo_bencina_real,
        total_cobrado_efectivo, total_cobrado_transferencia, efectivo_recibido, diferencia_efectivo,
        paradas_exitosas, paradas_fallidas, hora_inicio, hora_fin, tiempo_total_min,
        adherencia_pct, nota_cierre, cerrado_por
    ) VALUES (
        p_ruta_id, p_km_reales, p_litros, v_precio, round(p_litros * v_precio, 2),
        v_efectivo, v_transferencia, p_efectivo_recibido, v_diferencia,
        v_exitosas, v_fallidas, v_inicio, v_fin, least(extract(epoch FROM v_fin - v_inicio) / 60, 32767)::smallint,
        v_adherencia, v_nota, auth.uid()
    ) RETURNING id INTO v_id;

    UPDATE rutas_diarias SET estado = 'completada' WHERE id = p_ruta_id;
    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cerrar_ruta(bigint, numeric, numeric, numeric, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.cerrar_ruta(bigint, numeric, numeric, numeric, text) TO authenticated;

-- ─── Alta de usuarios sin administrador fijo por correo (DEF-22) ────────────
-- La lista blanca (validar_email_autorizado) ya exige que el correo exista en
-- usuarios, con su rol. Un alta fuera de ese camino nunca nace como admin.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.usuarios
       SET id = NEW.id,
           nombre = COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', nombre)
     WHERE email = NEW.email;

    IF NOT FOUND THEN
        INSERT INTO public.usuarios (id, email, nombre, rol)
        VALUES (NEW.id, NEW.email,
                COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), 'vendedor');
    END IF;
    RETURN NEW;
END;
$$;
