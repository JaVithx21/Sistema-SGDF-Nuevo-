/**
 * Instalación en una base nueva (DEP-01), con los pasos de docs/despliegue.md:
 * migraciones → seed.sql → usuarios → seed.sql → seed_planificar.sql.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { comoUsuario, crearBaseConMigraciones, leerSql } from './supabase-pglite';

let db: PGlite;
let chofer = '';
let jefe = '';

const filas = async <T>(sql: string) => (await db.query<T>(sql)).rows;
const crearAuth = async (email: string) =>
    (await db.query<{ id: string }>('INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), $1) RETURNING id', [email])).rows[0].id;
const SALDOS = `SELECT p.estado, p.saldo::int AS saldo FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
                 WHERE p.nota = 'Pedido de ensayo (seed)' ORDER BY c.rut`;
const INICIAL = [
    { estado: 'pendiente', saldo: 40000 },
    { estado: 'pendiente', saldo: 25000 },
    { estado: 'pendiente', saldo: 0 },
];

beforeAll(async () => {
    db = await crearBaseConMigraciones();
    await db.exec(leerSql('seed.sql'));
    chofer = await crearAuth('chofer.prueba@sgdf.test');
    jefe = await crearAuth('jefe.prueba@sgdf.test');
    await db.exec(leerSql('seed.sql'));
});
afterAll(() => db.close());

describe('DEP-01 · base nueva', () => {
    it('un correo que no está en usuarios no se puede crear en Auth', async () => {
        await expect(crearAuth('ajeno@t.test')).rejects.toThrow();
    });

    it('seed_planificar.sql deja los 3 pedidos sin ruta y con su saldo', async () => {
        await db.exec(leerSql('seed_planificar.sql'));
        expect(await filas('SELECT id FROM rutas_diarias')).toEqual([]);
        expect(await filas(SALDOS)).toEqual(INICIAL);
    });

    it('el recorrido completo se puede repetir: entregar, cobrar, cerrar y volver a planificar', async () => {
        await db.exec(leerSql('seed.sql')); // vuelve a crear la ruta de hoy
        const paradas = (await filas<{ id: number; ruta_id: number }>('SELECT id, ruta_id FROM ruta_paradas ORDER BY orden'));
        expect(paradas).toHaveLength(3);
        const cobros = [40000, 25000, null];
        for (const [i, p] of paradas.entries()) {
            await comoUsuario(db, chofer, (tx) =>
                tx.query(`SELECT marcar_parada($1,'entregado',NULL,$2,$3,NULL)`, [p.id, cobros[i], cobros[i] ? 'efectivo' : null]));
        }
        await comoUsuario(db, jefe, (tx) => tx.query('SELECT cerrar_ruta($1, 65000, 80, 9)', [paradas[0].ruta_id]));
        expect(await filas('SELECT estado FROM rutas_diarias')).toEqual([{ estado: 'completada' }]);

        await db.exec(leerSql('seed_planificar.sql'));
        expect(await filas('SELECT id FROM rutas_diarias')).toEqual([]);
        expect(await filas('SELECT id FROM liquidaciones_ruta')).toEqual([]);
        expect(await filas(SALDOS)).toEqual(INICIAL);
    });

    it('seed_limpieza.sql no deja datos de ensayo', async () => {
        await db.exec(leerSql('seed.sql'));
        await db.exec(leerSql('seed_limpieza.sql'));
        expect(await filas(`SELECT id FROM pedidos UNION ALL SELECT id FROM clientes UNION ALL SELECT id FROM rutas_diarias`)).toEqual([]);
    });
});
