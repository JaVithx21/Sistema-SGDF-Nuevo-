// Medidas de un producto por paquete (RSK-03). Con ellas, el cálculo de la ruta
// controla la capacidad del furgón.

/** Máximo que admite la columna volumen_unitario_m3 (numeric(8,5)) con holgura. */
const VOLUMEN_MAX_M3 = 100;
const PESO_MAX_KG = 10_000;

export interface Medidas {
    volumen_m3: number | null;
    peso_kg: number | null;
}

export type MedidasValidadas = { ok: true; medidas: Medidas } | { ok: false; error: string };

function leer(valor: unknown): number | null {
    if (valor === null || valor === undefined || valor === '') return null;
    return typeof valor === 'number' ? valor : NaN;
}

export function validarMedidas(entrada: { volumen_m3?: unknown; peso_kg?: unknown }): MedidasValidadas {
    const volumen_m3 = leer(entrada.volumen_m3);
    const peso_kg = leer(entrada.peso_kg);
    if (volumen_m3 !== null && !(volumen_m3 >= 0.00001 && volumen_m3 <= VOLUMEN_MAX_M3)) {
        return { ok: false, error: 'El volumen por paquete debe ser mayor que 0 m³ y hasta 100 m³.' };
    }
    if (peso_kg !== null && !(peso_kg >= 0 && peso_kg <= PESO_MAX_KG)) {
        return { ok: false, error: 'El peso por paquete no puede ser negativo ni superar 10.000 kg.' };
    }
    return { ok: true, medidas: { volumen_m3, peso_kg } };
}

/**
 * Columnas de `productos`. El volumen es obligatorio en la base y tiene un valor
 * por defecto: si no se indica, no se envía y se conserva el que tenía.
 */
export function columnasMedidas({ volumen_m3, peso_kg }: Medidas) {
    return {
        ...(volumen_m3 !== null ? { volumen_unitario_m3: volumen_m3 } : {}),
        peso_unitario_kg: peso_kg,
    };
}
