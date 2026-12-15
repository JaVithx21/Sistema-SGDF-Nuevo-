import { beforeEach, describe, expect, it, vi } from 'vitest';

// Acción completa cerrarRuta() (PBI-14): sesión, cookies y Supabase son dobles;
// se comprueba qué llega a cerrar_ruta() y que un error nunca sea un éxito.
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => ({})) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const sesion = vi.hoisted(() => ({ role: 'jefe_operaciones' as string }));
vi.mock('@/lib/security/auth-guard', () => ({
    requireAuth: vi.fn(async () => ({ user: { id: 'uid-jefe' }, role: sesion.role, error: null })),
}));

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createClient: () => ({ rpc }) }));

import { cerrarRuta } from './actions';

const entrada = { rutaId: 3, efectivoRecibido: 40_000, kmReales: 82.5, litros: 9.1, nota: '' };

describe('cerrarRuta() (PBI-14)', () => {
    beforeEach(() => {
        sesion.role = 'jefe_operaciones';
        rpc.mockReset().mockResolvedValue({ data: 11, error: null });
    });

    it('AC-LIQ-01: envía el cierre en una sola llamada', async () => {
        expect(await cerrarRuta(entrada)).toEqual({ success: true, data: { liquidacionId: 11 } });
        expect(rpc).toHaveBeenCalledOnce();
        expect(rpc).toHaveBeenCalledWith('cerrar_ruta', {
            p_ruta_id: 3, p_efectivo_recibido: 40_000, p_km_reales: 82.5, p_litros: 9.1, p_nota: null,
        });
    });

    it.each([
        ['ruta no válida', { rutaId: 0 }],
        ['efectivo negativo', { efectivoRecibido: -1 }],
        ['km en 0', { kmReales: 0 }],
        ['litros en 0', { litros: 0 }],
    ])('AC-LIQ-05: %s se rechaza sin llamar a la base', async (_caso, cambio) => {
        expect((await cerrarRuta({ ...entrada, ...cambio })).success).toBe(false);
        expect(rpc).not.toHaveBeenCalled();
    });

    it.each(['chofer', 'vendedor', 'gerente'])('AC-LIQ-06: %s no puede cerrar y no llega a la base', async (rol) => {
        sesion.role = rol;
        expect((await cerrarRuta(entrada)).success).toBe(false);
        expect(rpc).not.toHaveBeenCalled();
    });

    it.each([
        ['AC-LIQ-02', 'La caja no cuadra; escribe una observación que explique la diferencia.'],
        ['AC-LIQ-03', 'Quedan 2 parada(s) sin marcar; el chofer debe registrarlas antes del cierre.'],
        ['AC-LIQ-04', 'Esta ruta ya fue cerrada.'],
    ])('%s: la regla de la base llega tal cual', async (_ac, message) => {
        rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message } });
        expect(await cerrarRuta(entrada)).toEqual({ success: false, error: message });
    });

    it('AC-LIQ-06: 42501 responde un mensaje claro', async () => {
        rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'x' } });
        expect(await cerrarRuta(entrada)).toEqual({ success: false, error: 'No tienes permiso para cerrar rutas.' });
    });

    it('un error inesperado nunca se informa como éxito ni muestra su detalle', async () => {
        vi.spyOn(console, 'error').mockImplementationOnce(() => {});
        rpc.mockResolvedValue({ data: null, error: { code: '08006', message: 'connection failure' } });
        expect(await cerrarRuta(entrada)).toEqual({ success: false, error: 'No se pudo cerrar la ruta. Revisa tu conexión e intenta de nuevo.' });
    });
});
