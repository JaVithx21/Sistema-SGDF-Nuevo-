import { describe, expect, it } from 'vitest';
import { describirDiferencia, validarCierre } from './validar-cierre';

const base = { efectivoRecibido: 40_000, kmReales: 82.5, litros: 9.1, nota: '', efectivoRegistrado: 40_000 };

describe('validarCierre() (PBI-14)', () => {
    it('AC-LIQ-01: con la caja cuadrada la observación es opcional', () => {
        expect(validarCierre(base)).toEqual({ ok: true, cierre: { efectivoRecibido: 40_000, kmReales: 82.5, litros: 9.1, nota: null } });
    });

    it('AC-LIQ-01: una ruta sin efectivo se cierra con 0', () => {
        expect(validarCierre({ ...base, efectivoRecibido: 0, efectivoRegistrado: 0 }).ok).toBe(true);
    });

    it('AC-LIQ-02: con diferencia exige observación y la recorta', () => {
        expect(validarCierre({ ...base, efectivoRecibido: 38_000, nota: '   ' })).toMatchObject({ ok: false, error: expect.stringMatching(/no cuadra/) });
        expect(validarCierre({ ...base, efectivoRecibido: 38_000, nota: ' Faltó vuelto ' })).toMatchObject({ ok: true, cierre: { nota: 'Faltó vuelto' } });
    });

    it('sin el efectivo registrado no decide la diferencia: la compara la base', () => {
        expect(validarCierre({ ...base, efectivoRecibido: 38_000, efectivoRegistrado: null }).ok).toBe(true);
    });

    it.each([
        ['efectivo negativo', { efectivoRecibido: -1 }],
        ['efectivo vacío', { efectivoRecibido: undefined }],
        ['efectivo con decimales', { efectivoRecibido: 100.5 }],
        ['km en 0', { kmReales: 0 }],
        ['km sobre el máximo', { kmReales: 2001 }],
        ['km como texto', { kmReales: '80' }],
        ['litros en 0', { litros: 0 }],
        ['litros sobre el máximo', { litros: 501 }],
        ['litros NaN', { litros: NaN }],
        ['observación de 301 caracteres', { nota: 'a'.repeat(301) }],
    ])('AC-LIQ-05: rechaza %s', (_caso, cambio) => {
        expect(validarCierre({ ...base, ...cambio }).ok).toBe(false);
    });

    it('RNF-ACC-01: la diferencia se expresa con texto', () => {
        expect(describirDiferencia(0)).toBe('La caja cuadra');
        expect(describirDiferencia(-2000)).toBe('Faltan $2.000');
        expect(describirDiferencia(500)).toBe('Sobran $500');
    });
});
