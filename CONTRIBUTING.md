# Cómo continuar el proyecto

## Preparar el entorno

Seguir [docs/despliegue.md](docs/despliegue.md) con un proyecto de Supabase propio y usar `npm run dev` en vez de `npm start`. Para entender el sistema, partir por [docs/arquitectura.md](docs/arquitectura.md).

## Flujo de trabajo

1. Una rama por cambio, desde `main` actualizado: `feat/…`, `fix/…`, `docs/…`.
2. Commits convencionales: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`.
3. Pull request a `main` con qué hace, cómo se probó y su **trazabilidad** (PBI, AC, DEF o RSK).
4. CI en verde y aprobación de otra persona antes de integrar.

Antes de abrir el PR:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Pruebas

| Qué cambió | Dónde va la prueba |
|---|---|
| Un cálculo o una validación | Junto al archivo, en `src/lib/**/*.test.ts` |
| Una acción del servidor | Junto a la acción, simulando Supabase |
| Una tabla, permiso o función de la base | `src/test/db/*.db.test.ts`, sobre PGlite con las migraciones reales |

- El nombre de la prueba lleva el ID del criterio: `AC-LIQ-03 · con 2 paradas pendientes se rechaza`.
- Un defecto se corrige con una prueba que falle antes del cambio.
- Las pruebas `REG-` protegen los recorridos principales (`npm run test:regresion`). Si una falla, se corrige el código, no la prueba.

## Cambiar la base de datos

1. Crear `supabase/migrations/AAAAMMDDHHMMSS_descripcion.sql`. **Nunca editar una migración ya integrada.**
2. Escribirla para que se pueda aplicar dos veces (`IF NOT EXISTS`, `CREATE OR REPLACE`).
3. Tabla nueva: activar RLS, crear sus políticas y conceder permisos (`GRANT`) de forma explícita.
4. Función `SECURITY DEFINER`: fijar `search_path`, comprobar el rol dentro de la función y quitar la ejecución a `anon` y `public`.
5. Probarla en PGlite, integrarla y recién entonces aplicarla con `npx supabase db push`.

En la base compartida del equipo, el esquema base ya existe: ahí **no** se ejecuta `20261026140000_esquema_base.sql`. Cada migración nueva se aplica en *SQL Editor*.

## Seguridad

- Ninguna clave en el repositorio: solo `.env.example`, sin valores.
- Toda acción del servidor comprueba el rol; lo verifica `acciones-con-rol.test.ts`.
- Revisar `npm audit` antes de publicar una versión.

## Publicar una versión

1. Actualizar `version` en `package.json` y `RELEASE_NOTES.md`.
2. Crear una candidata (`vX.Y.Z-rc.N`) y verificarla en un clon limpio, con `npm run humo`.
3. Si cumple las condiciones de liberación, crear `vX.Y.Z`. **Un tag publicado no se mueve:** una corrección es una versión nueva.

## Trabajo futuro (FUT-01)

| Tema | Por qué quedó fuera | Por dónde empezar |
|---|---|---|
| Medir una jornada real | Requiere operar con clientes y cobros reales | Señales SE-01 a SE-05 en `docs/incremento-2/validacion.md` |
| Índice de eficiencia (IEL) | Falta medir el tiempo real por parada | ADR-05 y los datos de `liquidaciones_ruta` |
| Ubicación por parada | Registra datos personales del chofer | Definir finalidad, plazo y consentimiento antes del diseño |
| Modo sin conexión | Necesita una cola que no duplique cobros | ADR-03, «Revisar cuando» |
| Varios pagos por parada | No lo pidió la operación | Restricción `uq_pago_parada` |
| Reabrir una ruta cerrada | Riesgo de alterar la caja | ADR-05 |
| `middleware` → `proxy` | Aviso de Next.js 16, todavía funciona | `src/middleware.ts` |
