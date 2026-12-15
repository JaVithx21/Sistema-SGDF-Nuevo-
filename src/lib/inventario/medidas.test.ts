import { describe, expect, it } from 'vitest';
import { columnasMedidas, validarMedidas } from './medidas';

describe('medidas del producto (RSK-03)', () => {
    it('acepta volumen y peso por paquete', () => {
        const r = validarMedidas({ volumen_m3: 0.02, peso_kg: 1.5 });
        expect(r).toEqual({ ok: true, medidas: { volumen_m3: 0.02, peso_kg: 1.5 } });
        if (r.ok) expect(columnasMedidas(r.medidas)).toEqual({ volumen_unitario_m3: 0.02, peso_unitario_kg: 1.5 });
    });

    it('son opcionales: sin volumen no se envía la columna, que es obligatoria en la base', () => {
        const r = validarMedidas({});
        expect(r).toEqual({ ok: true, medidas: { volumen_m3: null, peso_kg: null } });
        if (r.ok) expect(columnasMedidas(r.medidas)).toEqual({ peso_unitario_kg: null });
    });

    it.each([
        ['volumen 0', { volumen_m3: 0 }],
        ['volumen negativo', { volumen_m3: -1 }],
        ['volumen fuera de rango', { volumen_m3: 1000 }],
        ['peso negativo', { peso_kg: -0.1 }],
        ['peso no numérico', { peso_kg: 'dos' }],
        ['volumen NaN', { volumen_m3: NaN }],
    ])('rechaza %s', (_caso, entrada) => {
        expect(validarMedidas(entrada).ok).toBe(false);
    });
});
