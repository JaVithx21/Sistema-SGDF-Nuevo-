import { NextResponse } from 'next/server';
import paquete from '../../../../package.json';

// Control de salud (OPS-02): dice si la aplicación responde y si la base
// contesta. Es público, así que no muestra la URL, las claves ni el error.

export const dynamic = 'force-dynamic';

const TIEMPO_MAX_MS = 3000;

async function baseResponde(): Promise<boolean> {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !clave) return false;
    try {
        const res = await fetch(`${url}/rest/v1/categorias?select=id&limit=1`, {
            headers: { apikey: clave },
            cache: 'no-store',
            signal: AbortSignal.timeout(TIEMPO_MAX_MS),
        });
        // Un 401 o 403 también significa que la base contestó: los permisos se prueban aparte
        return res.status < 500;
    } catch (err) {
        console.error('[salud] la base no responde:', err instanceof Error ? err.name : 'error');
        return false;
    }
}

export async function GET() {
    const disponible = await baseResponde();
    return NextResponse.json(
        {
            estado: disponible ? 'ok' : 'degradado',
            version: paquete.version,
            baseDatos: disponible ? 'disponible' : 'no disponible',
        },
        { status: disponible ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
    );
}
