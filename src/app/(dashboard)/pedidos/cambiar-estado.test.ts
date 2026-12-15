import { beforeEach, describe, expect, it, vi } from 'vitest';

// Acción completa cambiarEstadoPedido() (DEF-20): sesión, cookies y Supabase son
// dobles; se comprueba qué llega a la base y que un error nunca se informe como éxito.
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => ({})) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/security/auth-guard', () => ({
    requireRole: vi.fn(async () => ({ user: { id: 'uid' }, role: 'vendedor', error: null })),
}));

const bd = vi.hoisted(() => ({
    estado: 'pendiente',
    update: vi.fn(),
    respuesta: { data: [{ id: 7 }] as { id: number }[] | null, error: null as { code: string; message: string } | null },
}));
vi.mock('@/lib/supabase/server', () => ({
    createClient: () => ({
        from: () => ({
            select: () => ({ eq: () => ({ single: async () => ({ data: { estado: bd.estado }, error: null }) }) }),
            update: (valores: unknown) => {
                bd.update(valores);
                const filtro = { eq: () => filtro, select: async () => bd.respuesta };
                return filtro;
            },
        }),
    }),
}));

import { cambiarEstadoPedido } from './actions';

describe('cambiarEstadoPedido() (DEF-20)', () => {
    beforeEach(() => {
        bd.estado = 'pendiente';
        bd.update.mockReset();
        bd.respuesta = { data: [{ id: 7 }], error: null };
    });

    it.each(['entregado', 'anulado'] as const)('DEF-20: de pendiente pasa a %s', async (nuevo) => {
        expect(await cambiarEstadoPedido(7, nuevo)).toEqual({ success: true });
        expect(bd.update).toHaveBeenCalledWith({ estado: nuevo });
    });

    it('DEF-20: «confirmado» se rechaza sin llegar a la base', async () => {
        const res = await cambiarEstadoPedido(7, 'confirmado' as 'entregado');
        expect(res).toEqual({ success: false, error: 'Estado de pedido no válido.' });
        expect(bd.update).not.toHaveBeenCalled();
    });

    it.each([
        ['entregado', 'anulado', /ya fue entregado/],
        ['entregado', 'entregado', /ya fue entregado/],
        ['anulado', 'entregado', /anulado/],
    ] as const)('un pedido %s no pasa a %s', async (actual, nuevo, mensaje) => {
        bd.estado = actual;
        const res = await cambiarEstadoPedido(7, nuevo);
        expect(res.error).toMatch(mensaje);
        expect(bd.update).not.toHaveBeenCalled();
    });

    it('un error de la base no se informa como éxito ni muestra su detalle', async () => {
        vi.spyOn(console, 'error').mockImplementationOnce(() => {});
        bd.respuesta = { data: null, error: { code: '23514', message: 'violates check constraint "pedidos_estado_check"' } };
        expect(await cambiarEstadoPedido(7, 'entregado')).toEqual({ success: false, error: 'No se pudo actualizar el pedido. Intenta de nuevo.' });
    });

    it('DEF-18: si el chofer lo entregó mientras tanto, la anulación no se aplica', async () => {
        bd.respuesta = { data: [], error: null };
        const res = await cambiarEstadoPedido(7, 'anulado');
        expect(res.success).toBe(false);
        expect(res.error).toMatch(/cambió mientras/);
    });
});
