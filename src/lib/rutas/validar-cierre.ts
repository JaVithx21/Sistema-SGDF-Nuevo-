// Validación del cierre de ruta (PBI-14, ADR-05). Lógica pura: la usan el
// formulario (aviso inmediato) y la server action. cerrar_ruta() repite las
// reglas en la base, con los mismos límites.

import { formatearCLP } from './validar-cobro';

export const KM_MAX = 2000;
export const LITROS_MAX = 500;
export const NOTA_MAX_LENGTH = 300;
const EFECTIVO_MAX = 99_999_999;

export interface Cierre {
    efectivoRecibido: number;
    kmReales: number;
    litros: number;
    nota: string | null;
}

export type CierreValidado = { ok: true; cierre: Cierre } | { ok: false; error: string };

interface EntradaCierre {
    efectivoRecibido: unknown;
    kmReales: unknown;
    litros: unknown;
    nota?: unknown;
    /** Efectivo que registró el chofer. null = no se conoce aquí y lo compara la base. */
    efectivoRegistrado: number | null;
}

const enRango = (n: unknown, min: number, max: number): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

export function validarCierre({ efectivoRecibido, kmReales, litros, nota, efectivoRegistrado }: EntradaCierre): CierreValidado {
    if (!enRango(efectivoRecibido, 0, EFECTIVO_MAX) || !Number.isInteger(efectivoRecibido)) {
        return { ok: false, error: 'Indica el efectivo recibido en pesos enteros (0 si no hubo).' };
    }
    // 0,01: la base guarda dos decimales
    if (!enRango(kmReales, 0.01, KM_MAX)) {
        return { ok: false, error: 'Los kilómetros reales deben ser mayores que 0 y hasta 2.000.' };
    }
    if (!enRango(litros, 0.01, LITROS_MAX)) {
        return { ok: false, error: 'Los litros deben ser mayores que 0 y hasta 500.' };
    }
    const texto = typeof nota === 'string' ? nota.trim() : '';
    if (texto.length > NOTA_MAX_LENGTH) {
        return { ok: false, error: `La observación no puede superar ${NOTA_MAX_LENGTH} caracteres.` };
    }
    if (efectivoRegistrado !== null && efectivoRecibido !== efectivoRegistrado && !texto) {
        return { ok: false, error: 'La caja no cuadra; escribe una observación que explique la diferencia.' };
    }
    return { ok: true, cierre: { efectivoRecibido, kmReales, litros, nota: texto || null } };
}

/** Diferencia de caja en palabras: no depende solo del color (RNF-ACC-01). */
export function describirDiferencia(diferencia: number): string {
    if (diferencia === 0) return 'La caja cuadra';
    return diferencia < 0 ? `Faltan ${formatearCLP(-diferencia)}` : `Sobran ${formatearCLP(diferencia)}`;
}
