import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import paquete from '../../../../package.json';
import { GET } from './route';

const URL_BASE = 'https://proyecto-secreto.supabase.co';
const CLAVE = 'clave-de-prueba';
const fetchFalso = vi.fn();

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', URL_BASE);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', CLAVE);
    vi.stubGlobal('fetch', fetchFalso.mockReset());
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('GET /api/health (OPS-02)', () => {
    it.each([200, 401])('la base contesta %i: 200 con la versión', async (status) => {
        fetchFalso.mockResolvedValue(new Response('[]', { status }));
        const res = await GET();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ estado: 'ok', version: paquete.version, baseDatos: 'disponible' });
    });

    it.each([
        ['error 500', () => Promise.resolve(new Response('', { status: 500 }))],
        ['tiempo agotado', () => Promise.reject(new DOMException('', 'TimeoutError'))],
        ['sin red', () => Promise.reject(new TypeError(`fetch failed ${URL_BASE}`))],
    ])('%s: 503 sin mostrar la URL, la clave ni el error', async (_caso, respuesta) => {
        fetchFalso.mockImplementation(respuesta);
        const res = await GET();
        const texto = await res.text();
        expect(res.status).toBe(503);
        expect(texto).toContain('no disponible');
        expect(texto).not.toContain('secreto');
        expect(texto).not.toContain(CLAVE);
        expect(texto).not.toContain('fetch failed');
    });

    it('sin configuración: 503 sin llamar a la red', async () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
        expect((await GET()).status).toBe(503);
        expect(fetchFalso).not.toHaveBeenCalled();
    });
});
