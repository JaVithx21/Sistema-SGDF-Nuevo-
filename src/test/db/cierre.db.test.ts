/**
 * Cierre de ruta (PBI-14) y pedido entregado desde la ruta (DEF-18), sobre la
 * migración 20261215100000_cierre_ruta.sql.
 *
 * Semilla: 3 paradas con saldos de $40.000, $25.000 y $0.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { comoUsuario, crearBaseConMigraciones, leerSql, listarMigraciones } from './supabase-pglite';

let db: PGlite;
let chofer = '';
let jefe = '';
let vendedor = '';
let ruta = 0;
let paradas: number[] = [];

const filas = async <T>(sql: string, args: unknown[] = []) => (await db.query<T>(sql, args)).rows;
const uno = async <T>(sql: string, args: unknown[] = []) => (await filas<T>(sql, args))[0];

async function crearAuth(email: string): Promise<string> {
    const r = await uno<{ id: string }>(
        'INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), $1) RETURNING id',
        [email],
    );
    return r.id;
}

/** Base nueva con la ruta de la semilla, como la deja docs/despliegue.md. */
async function montar() {
    db = await crearBaseConMigraciones();
    await db.exec(leerSql('seed.sql'));
    chofer = await crearAuth('chofer.prueba@sgdf.test');
    jefe = await crearAuth('jefe.prueba@sgdf.test');
    await db.exec(leerSql('seed.sql'));
    await db.query(`INSERT INTO usuarios (email, nombre, rol) VALUES ('vendedor@t.test', 'Vendedor', 'vendedor')`);
    vendedor = await crearAuth('vendedor@t.test');
    ruta = (await uno<{ id: number }>('SELECT id FROM rutas_diarias')).id;
    paradas = (await filas<{ id: number }>('SELECT id FROM ruta_paradas ORDER BY orden')).map((r) => r.id);
}

const cerrar = (
    sub: string | null,
    efectivo: number | null,
    km: number | null = 80,
    litros: number | null = 9,
    nota: string | null = null,
) => comoUsuario(db, sub, (tx) => tx.query('SELECT cerrar_ruta($1,$2,$3,$4,$5)', [ruta, efectivo, km, litros, nota]));

const entregar = (i: number, monto: number | null = null, metodo: string | null = null, ref: string | null = null) =>
    comoUsuario(db, chofer, (tx) =>
        tx.query(`SELECT marcar_parada($1,'entregado',NULL,$2,$3,$4)`, [paradas[i], monto, metodo, ref]),
    );

const noEntregar = (i: number) =>
    comoUsuario(db, chofer, (tx) => tx.query(`SELECT marcar_parada($1,'fallido','Cliente ausente')`, [paradas[i]]));

const liquidaciones = () => filas<Record<string, unknown>>('SELECT * FROM liquidaciones_ruta');
const estadoRuta = async () => (await uno<{ estado: string }>('SELECT estado FROM rutas_diarias WHERE id = $1', [ruta])).estado;
const estadoPedido = async (i: number) =>
    (
        await uno<{ estado: string }>(
            'SELECT p.estado FROM pedidos p JOIN ruta_paradas rp ON rp.pedido_id = p.id WHERE rp.id = $1',
            [paradas[i]],
        )
    ).estado;

describe('cerrar_ruta() con la caja cuadrada', () => {
    beforeAll(montar);
    afterAll(() => db.close());

    it('AC-LIQ-03 · con 2 paradas pendientes se rechaza y nada cambia', async () => {
        await entregar(0, 40000, 'efectivo');
        const antes = await estadoRuta();
        await expect(cerrar(jefe, 40000)).rejects.toThrow(/Quedan 2 parada/);
        expect(await liquidaciones()).toHaveLength(0);
        expect(await estadoRuta()).toBe(antes);
    });

    it('DEF-18 · entregado deja el pedido entregado; no entregado lo deja pendiente', async () => {
        await entregar(1, 10000, 'transferencia', 'REF-1');
        await noEntregar(2);
        expect([await estadoPedido(0), await estadoPedido(1), await estadoPedido(2)]).toEqual([
            'entregado',
            'entregado',
            'pendiente',
        ]);
    });

    it.each(['chofer', 'vendedor', 'anon'])('AC-LIQ-06 · %s no puede cerrar la ruta (42501)', async (rol) => {
        const sub = { chofer, vendedor, anon: null }[rol] ?? null;
        await expect(cerrar(sub, 40000)).rejects.toMatchObject({ code: '42501' });
        expect(await liquidaciones()).toHaveLength(0);
    });

    it.each<[string, number | null, number | null, number | null]>([
        ['efectivo negativo', -1, 80, 9],
        ['efectivo vacío', null, 80, 9],
        ['kilómetros en 0', 40000, 0, 9],
        ['kilómetros sobre 2.000', 40000, 2001, 9],
        ['kilómetros no numéricos', 40000, NaN, 9],
        ['litros en 0', 40000, 80, 0],
        ['litros sobre 500', 40000, 80, 501],
    ])('AC-LIQ-05 · %s se rechaza y nada cambia', async (_caso, efectivo, km, litros) => {
        await expect(cerrar(jefe, efectivo, km, litros)).rejects.toThrow();
        expect(await liquidaciones()).toHaveLength(0);
        expect(await estadoRuta()).not.toBe('completada');
    });

    it('AC-LIQ-01 · una liquidación con diferencia 0, totales iguales a los pagos y ruta completada', async () => {
        await cerrar(jefe, 40000);
        const [l, ...resto] = await liquidaciones();
        expect(resto).toHaveLength(0);
        expect(l).toMatchObject({
            total_cobrado_efectivo: '40000.00',
            total_cobrado_transferencia: '10000.00',
            efectivo_recibido: '40000.00',
            diferencia_efectivo: '0.00',
            paradas_exitosas: 2,
            paradas_fallidas: 1,
            cerrado_por: jefe,
        });
        const pagos = await uno<{ total: string }>('SELECT sum(monto) AS total FROM pagos WHERE parada_id IS NOT NULL');
        expect(Number(l.total_cobrado_efectivo) + Number(l.total_cobrado_transferencia)).toBe(Number(pagos.total));
        expect(await estadoRuta()).toBe('completada');
    });

    it('SE-02 · paradas marcadas en el orden planificado: 100', async () => {
        expect((await liquidaciones())[0].adherencia_pct).toBe('100.00');
    });

    it('AC-LIQ-04 · 20 cierres repetidos dejan 1 liquidación con los datos del primero', async () => {
        const r = await Promise.allSettled(Array.from({ length: 20 }, () => cerrar(jefe, 40000, 999, 99)));
        for (const x of r) {
            expect(x.status).toBe('rejected');
            expect(String((x as PromiseRejectedResult).reason)).toMatch(/ya fue cerrada/);
        }
        const l = await liquidaciones();
        expect(l).toHaveLength(1);
        expect(l[0].km_reales).toBe('80.00');
    });

    it('AC-LIQ-06 · la API no modifica liquidaciones_ruta: el jefe la lee y el chofer no', async () => {
        await comoUsuario(db, jefe, (tx) => tx.query('UPDATE liquidaciones_ruta SET efectivo_recibido = 1'));
        expect((await liquidaciones())[0].efectivo_recibido).toBe('40000.00');
        const leer = (sub: string) => comoUsuario(db, sub, (tx) => tx.query('SELECT id FROM liquidaciones_ruta'));
        expect((await leer(jefe)).rows).toHaveLength(1);
        expect((await leer(chofer)).rows).toHaveLength(0);
    });

    it('las migraciones se pueden aplicar otra vez y las semillas funcionan con una ruta cerrada', async () => {
        for (const f of listarMigraciones().slice(1)) await db.exec(leerSql(f));
        expect(await liquidaciones()).toHaveLength(1);
        await db.exec(leerSql('seed_medicion.sql'));
        await db.exec(leerSql('seed_limpieza.sql'));
        expect(await liquidaciones()).toHaveLength(0);
    });
});

describe('cerrar_ruta() con diferencia de caja y otro orden', () => {
    beforeAll(montar);
    afterAll(() => db.close());

    it('DEF-18 · un pedido anulado por la oficina no se puede entregar', async () => {
        await db.query(`UPDATE pedidos SET estado = 'anulado' WHERE id = (SELECT pedido_id FROM ruta_paradas WHERE id = $1)`, [paradas[2]]);
        await expect(entregar(2)).rejects.toThrow(/anulado por la oficina/);
        await noEntregar(2);
    });

    it('AC-LIQ-02 · $38.000 sobre $40.000: sin observación se rechaza, con observación guarda -2.000', async () => {
        await entregar(1);
        await entregar(0, 40000, 'efectivo');
        // Horas fijas: la segunda parada se marcó antes que la primera.
        for (const [i, hora] of [[0, '11:00'], [1, '10:00'], [2, '12:00']] as const)
            await db.query(`UPDATE ruta_paradas SET entregado_at = ('2026-12-15 ' || $2)::timestamptz WHERE id = $1`, [paradas[i], hora]);

        await expect(cerrar(jefe, 38000)).rejects.toThrow(/no cuadra/);
        await expect(cerrar(jefe, 38000, 80, 9, '   ')).rejects.toThrow(/no cuadra/);
        expect(await liquidaciones()).toHaveLength(0);

        await cerrar(jefe, 38000, 80, 9, 'Faltó vuelto');
        expect((await liquidaciones())[0]).toMatchObject({ diferencia_efectivo: '-2000.00', nota_cierre: 'Faltó vuelto' });
    });

    it('SE-02 · con una de 3 paradas fuera de orden baja a 66,67', async () => {
        expect((await liquidaciones())[0].adherencia_pct).toBe('66.67');
    });
});

describe('instalación en una base nueva', () => {
    beforeAll(montar);
    afterAll(() => db.close());

    it('DEF-19 · la semilla deja un jefe de operaciones que puede entrar a Rutas', async () => {
        const r = await uno<{ rol: string }>('SELECT rol::text FROM usuarios WHERE id = $1', [jefe]);
        expect(r.rol).toBe('jefe_operaciones');
    });

    it('DEF-22 · ninguna función de la base contiene un correo fijo', async () => {
        const r = await filas<{ proname: string }>(
            `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname IN ('public', 'private') AND p.prokind = 'f'
                AND p.prosrc ~* '[a-z0-9._-]+@[a-z0-9-]+\\.[a-z]+'`,
        );
        expect(r).toEqual([]);
    });
});
