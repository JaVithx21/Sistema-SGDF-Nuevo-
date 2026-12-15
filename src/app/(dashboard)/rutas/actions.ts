'use server';

import { createClient } from '@/lib/supabase/server';
import { requireAuth } from '@/lib/security/auth-guard';
import { obtenerParametrosOperacionales } from '@/lib/parametros';
import { calcularConOrs } from '@/lib/rutas/ors';
import { FirmaNoConfiguradaError, firmarRuta, verificarFirma, type RutaSinFirma } from '@/lib/rutas/firma';
import { esFechaIso, hoyEnChile } from '@/lib/rutas/fecha';
import { validarCierre } from '@/lib/rutas/validar-cierre';
import { horaASegundos, m3ADm3, segundosAHora, type ParadaEntrada } from '@/lib/rutas/optimizador';
import type { UserRole } from '@/constants/roles';
import type { RutaCalculada } from '@/types/planificador';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';

// ─── Configuración ──────────────────────────────────────────────────────────

/** Mismos roles que ven /rutas en el menú (src/constants/roles.ts). */
const ROLES_PLANIFICADOR: UserRole[] = ['admin', 'jefe_operaciones'];
/** ORS Directions admite hasta 50 puntos: depósito (ida y vuelta) + 48 paradas. */
const MAX_PARADAS = 48;
/** Tiempo de descarga estimado por cliente. */
const SERVICIO_SEG = 10 * 60;
const ESTADOS_PLANIFICABLES = ['pendiente', 'confirmado'];

type Resultado<T> = { success: true; data: T } | { success: false; error: string };

// ─── Helpers ────────────────────────────────────────────────────────────────

function aNumero(valor: unknown): number | null {
    if (valor === null || valor === undefined || valor === '') return null;
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
}

/** PostgREST puede devolver una relación como objeto o como arreglo. */
function uno<T>(valor: T | T[] | null | undefined): T | null {
    return Array.isArray(valor) ? (valor[0] ?? null) : (valor ?? null);
}

const esId = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;

const SIN_SECRETO = 'Falta configurar RUTAS_FIRMA_SECRET en el servidor (ver README).';

async function autorizar(): Promise<{ userId: string } | { error: string }> {
    const { user, role, error } = await requireAuth();
    if (error || !user || !role) return { error: error ?? 'No autenticado.' };
    if (!ROLES_PLANIFICADOR.includes(role)) return { error: 'Solo administración o jefatura de operaciones pueden gestionar rutas.' };
    return { userId: user.id };
}

interface PedidoBD {
    id: number;
    estado: string;
    clientes: {
        razon_social: string;
        lat: unknown;
        lng: unknown;
        ventana_inicio: string | null;
        ventana_fin: string | null;
    } | null;
    detalle_pedidos: Array<{
        cantidad: unknown;
        productos: { volumen_unitario_m3: unknown; peso_unitario_kg: unknown } | null;
    }>;
}

interface VehiculoBD {
    id: number;
    capacidad_vol_m3: unknown;
    capacidad_peso_kg: unknown;
    rendimiento_kml: unknown;
    activo: boolean | null;
}

interface PedidoListo {
    id: number;
    clienteNombre: string;
    lat: number | null;
    lng: number | null;
    ventanaInicio: string | null;
    ventanaFin: string | null;
    volumenM3: number;
    pesoKg: number;
}

/**
 * Relee los pedidos desde la BD y verifica que se puedan planificar:
 * existen, están pendientes o confirmados y no están ya en otra ruta.
 */
async function cargarPedidos(
    supabase: ReturnType<typeof createClient>,
    ids: number[]
): Promise<{ pedidos: PedidoListo[] } | { error: string }> {
    const [pedidosRes, enRutaRes] = await Promise.all([
        supabase
            .from('pedidos')
            .select(
                'id, estado, clientes(razon_social, lat, lng, ventana_inicio, ventana_fin), detalle_pedidos(cantidad, productos(volumen_unitario_m3, peso_unitario_kg))'
            )
            .in('id', ids),
        supabase.from('ruta_paradas').select('pedido_id').in('pedido_id', ids).neq('estado', 'fallido'),
    ]);

    if (pedidosRes.error || enRutaRes.error) return { error: 'No se pudieron leer los pedidos.' };

    const yaEnRuta = new Set((enRutaRes.data ?? []).map((r) => Number(r.pedido_id)));
    const filas = (pedidosRes.data ?? []) as unknown as PedidoBD[];

    if (filas.length !== ids.length) return { error: 'Algún pedido seleccionado ya no existe.' };

    const pedidos: PedidoListo[] = [];
    for (const p of filas) {
        if (!ESTADOS_PLANIFICABLES.includes(p.estado)) {
            return { error: `El pedido #${p.id} está "${p.estado}" y no se puede planificar.` };
        }
        if (yaEnRuta.has(p.id)) return { error: `El pedido #${p.id} ya está asignado a una ruta.` };

        const cliente = uno(p.clientes);
        let volumenM3 = 0;
        let pesoKg = 0;
        for (const d of p.detalle_pedidos ?? []) {
            const cantidad = aNumero(d.cantidad) ?? 0;
            const prod = uno(d.productos);
            volumenM3 += cantidad * (aNumero(prod?.volumen_unitario_m3) ?? 0);
            pesoKg += cantidad * (aNumero(prod?.peso_unitario_kg) ?? 0);
        }

        pedidos.push({
            id: Number(p.id),
            clienteNombre: cliente?.razon_social ?? `Pedido #${p.id}`,
            lat: aNumero(cliente?.lat),
            lng: aNumero(cliente?.lng),
            ventanaInicio: cliente?.ventana_inicio ?? null,
            ventanaFin: cliente?.ventana_fin ?? null,
            volumenM3,
            pesoKg,
        });
    }
    return { pedidos };
}

// ─── CALCULAR RUTA (no guarda nada) ─────────────────────────────────────────

export async function calcularRuta(input: {
    sucursalId: number;
    choferId: number;
    pedidoIds: number[];
}): Promise<Resultado<RutaCalculada>> {
    const auth = await autorizar();
    if ('error' in auth) return { success: false, error: auth.error };

    const { sucursalId, choferId, pedidoIds } = input;
    if (!esId(sucursalId) || !esId(choferId)) return { success: false, error: 'Selecciona el punto de origen y el chofer.' };
    if (!Array.isArray(pedidoIds) || pedidoIds.length === 0 || !pedidoIds.every(esId)) {
        return { success: false, error: 'Selecciona al menos un pedido.' };
    }
    const ids = [...new Set(pedidoIds)];
    if (ids.length > MAX_PARADAS) return { success: false, error: `Máximo ${MAX_PARADAS} pedidos por ruta.` };

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    const [sucursalRes, choferRes, parametros, carga] = await Promise.all([
        supabase.from('sucursales').select('id, lat, lng, activo').eq('id', sucursalId).single(),
        supabase
            .from('choferes')
            .select('id, activo, turno_inicio, turno_fin, vehiculos(id, capacidad_vol_m3, capacidad_peso_kg, rendimiento_kml, activo)')
            .eq('id', choferId)
            .single(),
        obtenerParametrosOperacionales(supabase),
        cargarPedidos(supabase, ids),
    ]);

    const sucursal = sucursalRes.data;
    const depLat = aNumero(sucursal?.lat);
    const depLng = aNumero(sucursal?.lng);
    if (!sucursal?.activo || depLat === null || depLng === null) {
        return { success: false, error: 'El punto de origen no existe, está inactivo o no tiene coordenadas.' };
    }

    const chofer = choferRes.data;
    const vehiculo = uno((chofer?.vehiculos ?? null) as unknown as VehiculoBD | VehiculoBD[] | null);
    if (!chofer?.activo) return { success: false, error: 'El chofer no existe o está inactivo.' };
    if (!vehiculo || vehiculo.activo === false) {
        return { success: false, error: 'El chofer no tiene un vehículo activo asignado (Administración → Choferes).' };
    }
    const capacidadM3 = aNumero(vehiculo.capacidad_vol_m3);
    if (!capacidadM3) return { success: false, error: 'El vehículo no tiene capacidad de volumen registrada.' };
    const capacidadKg = aNumero(vehiculo.capacidad_peso_kg);

    if ('error' in carga) return { success: false, error: carga.error };

    const sinUbicacion = carga.pedidos.filter((p) => p.lat === null || p.lng === null);
    const ruteables = carga.pedidos.filter((p) => p.lat !== null && p.lng !== null);
    if (ruteables.length === 0) {
        return { success: false, error: 'Ninguno de los pedidos seleccionados tiene la ubicación del cliente.' };
    }

    const paradas: ParadaEntrada[] = ruteables.map((p) => ({
        pedidoId: p.id,
        ubicacion: { lat: p.lat as number, lng: p.lng as number },
        volumenDm3: m3ADm3(p.volumenM3),
        pesoKg: Math.ceil(p.pesoKg),
        ventana: p.ventanaInicio && p.ventanaFin ? [horaASegundos(p.ventanaInicio), horaASegundos(p.ventanaFin)] : null,
        servicioSeg: SERVICIO_SEG,
    }));

    const turnoInicio = (chofer.turno_inicio as string | null) ?? parametros.turnoInicioDefecto;
    const turnoFin = (chofer.turno_fin as string | null) ?? parametros.turnoFinDefecto;

    const calculo = await calcularConOrs(
        {
            deposito: { lat: depLat, lng: depLng },
            capacidadDm3: m3ADm3(capacidadM3),
            capacidadKg: capacidadKg !== null ? Math.floor(capacidadKg) : null,
            turno: [horaASegundos(turnoInicio), horaASegundos(turnoFin)],
        },
        paradas
    );

    const porId = new Map(ruteables.map((p) => [p.id, p]));
    const visitas = calculo.resultado.visitas.filter((v) => porId.has(v.pedidoId));
    const kmTotal = Math.round(calculo.resultado.distanciaM / 100) / 10;
    const rendimiento = aNumero(vehiculo.rendimiento_kml);
    const litros = rendimiento && rendimiento > 0 ? Math.round((kmTotal / rendimiento) * 100) / 100 : null;

    const advertencias = [...calculo.advertencias];
    if (calculo.resultado.sinAsignar.length > 0) {
        advertencias.push(
            `${calculo.resultado.sinAsignar.length} pedido(s) no se asignaron: no caben en el vehículo o su horario de recepción no es alcanzable.`
        );
    }
    if (sinUbicacion.length > 0) {
        advertencias.push(`${sinUbicacion.length} pedido(s) quedaron fuera porque el cliente no tiene ubicación.`);
    }

    const ruta: RutaSinFirma = {
        paradas: visitas.map((v, i) => {
            const p = porId.get(v.pedidoId) as PedidoListo;
            return {
                pedidoId: p.id,
                orden: i + 1,
                clienteNombre: p.clienteNombre,
                lat: p.lat as number,
                lng: p.lng as number,
                llegada: v.llegadaSeg !== null ? segundosAHora(v.llegadaSeg) : null,
                kmAcumulados: v.distanciaAcumM !== null ? Math.round(v.distanciaAcumM / 100) / 10 : null,
                volumenM3: p.volumenM3,
            };
        }),
        pedidosNoAsignados: calculo.resultado.sinAsignar,
        pedidosSinUbicacion: sinUbicacion.map((p) => p.id),
        kmTotal,
        duracionMin: Math.round(calculo.resultado.duracionSeg / 60),
        simulada: calculo.simulada,
        motivoRespaldo: calculo.motivoRespaldo,
        geojsonRuta: calculo.geojsonRuta,
        advertencias,
        volumenTotalM3: visitas.reduce((acc, v) => acc + (porId.get(v.pedidoId)?.volumenM3 ?? 0), 0),
        pesoTotalKg: visitas.reduce((acc, v) => acc + (porId.get(v.pedidoId)?.pesoKg ?? 0), 0),
        litrosEstimados: litros,
        costoCombustibleClp: litros !== null ? Math.round(litros * parametros.precioLitroDiesel) : null,
        precioLitroReferencia: parametros.precioLitroDiesel,
    };

    try {
        return { success: true, data: { ...ruta, firma: firmarRuta(ruta, { sucursalId, choferId }) } };
    } catch (err) {
        if (err instanceof FirmaNoConfiguradaError) return { success: false, error: SIN_SECRETO };
        throw err;
    }
}

// ─── GUARDAR RUTA (PBI-04) ──────────────────────────────────────────────────

export async function guardarRuta(input: {
    fecha: string;
    sucursalId: number;
    choferId: number;
    ruta: RutaCalculada;
}): Promise<Resultado<{ rutaId: number }>> {
    const auth = await autorizar();
    if ('error' in auth) return { success: false, error: auth.error };

    const { fecha, sucursalId, choferId, ruta } = input;
    if (!esFechaIso(fecha)) return { success: false, error: 'Fecha no válida.' };
    if (fecha < hoyEnChile()) return { success: false, error: 'No se puede planificar una ruta en una fecha pasada.' };
    if (!esId(sucursalId) || !esId(choferId)) return { success: false, error: 'Punto de origen o chofer no válido.' };

    const paradas = ruta?.paradas ?? [];
    const ordenValido = paradas.every((p, i) => esId(p.pedidoId) && p.orden === i + 1);
    if (paradas.length === 0 || !ordenValido) return { success: false, error: 'La ruta no tiene paradas válidas.' };

    // DEF-14 (ADR-04): antes de tocar la base, la ruta debe ser exactamente la
    // que calculó el servidor para este chofer y este origen.
    let firma: ReturnType<typeof verificarFirma>;
    try {
        firma = verificarFirma(ruta, { sucursalId, choferId });
    } catch (err) {
        if (err instanceof FirmaNoConfiguradaError) return { success: false, error: SIN_SECRETO };
        throw err;
    }
    if (!firma.ok) {
        return {
            success: false,
            error: firma.motivo === 'vencida'
                ? 'El cálculo de la ruta venció; vuelve a calcularla.'
                : 'La ruta fue modificada; vuelve a calcularla.',
        };
    }

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    // DEF-15: ruta y paradas en una sola transacción. guardar_ruta() revalida en
    // la base rol, chofer, pedidos y capacidad, y toma de la base coordenadas,
    // ventanas y volúmenes; del cálculo firmado solo usa ids, orden, km y resumen.
    const { data: rutaId, error } = await supabase.rpc('guardar_ruta', {
        p_fecha: fecha,
        p_sucursal_id: sucursalId,
        p_chofer_id: choferId,
        p_paradas: paradas.map((p) => ({ pedido_id: p.pedidoId, orden: p.orden, km_acumulados: p.kmAcumulados ?? null })),
        p_resumen: {
            km_planificados: ruta.kmTotal,
            duracion_s: Math.round(ruta.duracionMin * 60),
            simulada: ruta.simulada,
            geojson_ruta: ruta.simulada ? null : (ruta.geojsonRuta ?? null),
            advertencias: ruta.advertencias,
            bencina_proyectada_lts: ruta.litrosEstimados,
            costo_bencina_proyectado: ruta.costoCombustibleClp,
            precio_litro_referencia: ruta.precioLitroReferencia,
        },
    });

    if (error) {
        if (error.code === '23505') {
            if (error.message.includes('uq_ruta_chofer_fecha')) {
                return { success: false, error: 'Ese chofer ya tiene una ruta para esa fecha.' };
            }
            if (error.message.includes('uq_parada_pedido_ruta')) {
                return { success: false, error: 'Hay un pedido repetido en la ruta.' };
            }
            return { success: false, error: 'El vehículo de ese chofer ya tiene una ruta para esa fecha. Elige otra fecha u otro chofer.' };
        }
        if (error.code === '42501') return { success: false, error: 'No tienes permiso para guardar rutas.' };
        // Reglas de negocio escritas en la función SQL (capacidad, pedidos, orden…)
        if (error.code === 'P0001') return { success: false, error: error.message };
        if (error.code === 'PGRST202') {
            return { success: false, error: 'Falta aplicar la migración de guardar_ruta en la base (ver README).' };
        }
        console.error('[rutas] guardar_ruta:', error.code, error.message);
        return { success: false, error: 'No se pudo guardar la ruta.' };
    }

    revalidatePath('/rutas');
    revalidatePath('/mi-ruta');
    return { success: true, data: { rutaId: Number(rutaId) } };
}

// ─── CERRAR RUTA (PBI-14) ───────────────────────────────────────────────────
// cerrar_ruta() calcula los cobros desde la base, exige todas las paradas
// marcadas y deja una sola liquidación por ruta (ADR-05). Aquí solo se validan
// los datos que ingresa el jefe.

export async function cerrarRuta(input: {
    rutaId: number;
    efectivoRecibido: number;
    kmReales: number;
    litros: number;
    nota?: string;
}): Promise<Resultado<{ liquidacionId: number }>> {
    const auth = await autorizar();
    if ('error' in auth) return { success: false, error: auth.error };

    if (!esId(input.rutaId)) return { success: false, error: 'Ruta no válida.' };
    // El efectivo registrado lo lee la base: no se confía en el del navegador
    const validacion = validarCierre({ ...input, efectivoRegistrado: null });
    if (!validacion.ok) return { success: false, error: validacion.error };
    const { efectivoRecibido, kmReales, litros, nota } = validacion.cierre;

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    const { data: liquidacionId, error } = await supabase.rpc('cerrar_ruta', {
        p_ruta_id: input.rutaId,
        p_efectivo_recibido: efectivoRecibido,
        p_km_reales: kmReales,
        p_litros: litros,
        p_nota: nota,
    });

    if (error) {
        if (error.code === '42501') return { success: false, error: 'No tienes permiso para cerrar rutas.' };
        if (error.code === 'P0001') return { success: false, error: error.message };
        if (error.code === 'PGRST202') {
            return { success: false, error: 'Falta aplicar la migración de cierre de ruta en la base (ver docs/despliegue.md).' };
        }
        console.error('[rutas] cerrar_ruta:', error.code, error.message);
        return { success: false, error: 'No se pudo cerrar la ruta. Revisa tu conexión e intenta de nuevo.' };
    }

    revalidatePath('/rutas');
    return { success: true, data: { liquidacionId: Number(liquidacionId) } };
}
