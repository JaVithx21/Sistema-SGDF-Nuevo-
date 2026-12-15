-- ═══════════════════════════════════════════════════════════════════════════
--  Deja los 3 pedidos de ensayo SIN ruta, listos para planificar desde la app
--
--  seed.sql ya crea la ruta de hoy del chofer de prueba, y un chofer tiene una
--  sola ruta por día (uq_ruta_chofer_fecha). Para recorrer todo el flujo
--  (planificar, entregar, cobrar y cerrar) hay que partir sin esa ruta.
--
--  Orden: seed.sql (dos veces, ver docs/despliegue.md) y luego este archivo.
--  Se puede repetir: borra la ruta de hoy del ensayo con sus cobros y su
--  liquidación, y devuelve los pedidos a pendiente. Solo toca datos «(seed)».
-- ═══════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
    v_hoy   CONSTANT date := (now() AT TIME ZONE 'America/Santiago')::date;
    v_rutas bigint[];
BEGIN
    IF NOT EXISTS (SELECT 1 FROM choferes WHERE nombre_completo = 'Chofer de Prueba (seed)') THEN
        RAISE EXCEPTION 'Falta el chofer de prueba: crea sus usuarios en Authentication y ejecuta seed.sql otra vez.';
    END IF;

    -- Rutas de hoy del ensayo y cualquier otra que tenga sus pedidos
    SELECT coalesce(array_agg(rd.id), '{}') INTO v_rutas
      FROM rutas_diarias rd
     WHERE (rd.fecha = v_hoy
            AND (rd.chofer_id IN (SELECT id FROM choferes WHERE nombre_completo = 'Chofer de Prueba (seed)')
                 OR rd.vehiculo_id IN (SELECT id FROM vehiculos WHERE patente IN ('SEED01', 'SEED02'))))
        OR rd.id IN (SELECT rp.ruta_id FROM ruta_paradas rp JOIN pedidos p ON p.id = rp.pedido_id
                      WHERE p.nota = 'Pedido de ensayo (seed)');

    -- Cobros y liquidaciones antes que las rutas (sus llaves no tienen cascada)
    DELETE FROM pagos WHERE parada_id IN (SELECT id FROM ruta_paradas WHERE ruta_id = ANY (v_rutas));
    DELETE FROM liquidaciones_ruta WHERE ruta_id = ANY (v_rutas);
    DELETE FROM rutas_diarias WHERE id = ANY (v_rutas);

    UPDATE pedidos SET estado = 'pendiente' WHERE nota = 'Pedido de ensayo (seed)' AND estado = 'entregado';

    RAISE NOTICE 'Listo: % ruta(s) de ensayo eliminada(s); los pedidos (seed) se pueden planificar.', cardinality(v_rutas);
END $$;

-- Comprobación: 3 pedidos pendientes, con saldos de $40.000, $25.000 y $0
SELECT c.razon_social, p.estado, p.saldo
  FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
 WHERE p.nota = 'Pedido de ensayo (seed)'
 ORDER BY c.rut;
