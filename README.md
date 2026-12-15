# SGDF — Sistema de Gestión de la Distribuidora de Flores

Módulo de **Rutas de Entrega** (Taller de Desarrollo de Software, INF524 · UCM).
Equipo: Javier Catalán y Martín Ferrada.

**Versión final:** `v1.0.0` · [Notas de versión](RELEASE_NOTES.md)

| Quiero… | Documento |
|---|---|
| Instalarlo desde cero | [Guía de instalación](docs/despliegue.md) |
| Usarlo | [Manual de usuario](docs/manual-usuario.md) |
| Operarlo o recuperarlo de una falla | [Guía de operación](docs/operacion.md) |
| Entender cómo funciona | [Arquitectura](docs/arquitectura.md) y [decisiones](docs/adr/) |
| Continuarlo | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Ver pruebas, defectos y limitaciones | [docs/liberacion](docs/liberacion/README.md) |

**Flujo del Incremento Funcional 1:** el jefe de operaciones planifica la ruta del día con OpenRouteService (capacidad del furgón y horarios de recepción) → el chofer la ejecuta en **Mi ruta** y marca cada parada como *Entregado* o *No entregado* con motivo → el estado queda guardado y el jefe ve el avance.

**Flujo del Incremento Funcional 2:** al marcar *Entregado*, el chofer registra el **cobro** (efectivo, transferencia o sin cobro) → el saldo del pedido se descuenta una sola vez → el jefe ve en **Rutas** el total cobrado por método y lo pendiente. El jefe también puede corregir en el mapa la ubicación de un cliente. Detalle y evidencia: [`docs/incremento-2/`](docs/incremento-2/README.md).

**Versión final:** cuando vuelve el furgón, el jefe **cierra la ruta** → el sistema compara el efectivo recibido con los cobros, registra kilómetros y combustible, y guarda una sola liquidación. Detalle: [`docs/liberacion/`](docs/liberacion/README.md).

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, RLS) · OpenRouteService · Leaflet · Vitest · GitHub Actions.

---

## Requisitos
- Node.js 20.9 o superior, y npm.
- Un proyecto de Supabase.
- Opcional: un token de [OpenRouteService](https://account.heigit.org) (plan gratuito: 50 optimizaciones por día). Sin él, la ruta se calcula con el respaldo local.

## Instalación
Resumen para quien ya tiene la base creada. La guía completa, paso a paso, está en [docs/despliegue.md](docs/despliegue.md).

```bash
git clone https://github.com/JaVithx21/Sistema-SGDF-Nuevo-.git
cd Sistema-SGDF-Nuevo-
git checkout v1.0.0
cp .env.example .env.local      # completar los valores (nunca subirlos al repositorio)
npm ci
```

### Variables de entorno
Están en `.env.example`. Bastan estas:

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública (la protege RLS) |
| `ORS_API_KEY` | Geocodificación, optimización y trazado de rutas. Sin ella, las rutas se calculan con el respaldo local («simulada») |
| `RUTAS_FIRMA_SECRET` | Firma del cálculo de ruta (DEF-14): el servidor solo guarda la ruta que él calculó. Mínimo 32 caracteres; generarla con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `HUMO_CHOFER_EMAIL`, `HUMO_CHOFER_PASSWORD`, `HUMO_JEFE_EMAIL`, `HUMO_JEFE_PASSWORD` | Solo para `npm run humo` (prueba contra Supabase): usuarios de prueba con rol chofer y jefe de operaciones |

## Base de datos
Las migraciones están en `supabase/migrations/`:

| Migración | Contenido |
|---|---|
| `20261026140000_esquema_base.sql` | Esquema real versionado (tablas, RLS, triggers y funciones) |
| `20261026150000_rutas_y_paradas.sql` | Estado de parada, unicidad por chofer/vehículo y fecha, y RLS de rutas |
| `20261026150100_funciones_chofer.sql` | `mi_ruta_hoy()` y `marcar_parada()` (SECURITY DEFINER) |
| `20261116100000_permisos_por_rol.sql` | Políticas por rol en clientes, pedidos, detalle y pagos; funciones heredadas sin acceso anónimo (DEF-09, DEF-10, DEF-11) |
| `20261117100000_cobro_en_terreno.sql` | `pagos.parada_id` único, `marcar_parada()` con cobro y `mi_ruta_hoy()` con `monto_por_cobrar` (ADR-03) |
| `20261117120000_guardar_ruta.sql` | `guardar_ruta()`: ruta y paradas en una transacción que revalida la capacidad (DEF-15) |
| `20261215100000_cierre_ruta.sql` | `cerrar_ruta()`, pedido entregado desde la ruta y alta de usuarios sin correo fijo (PBI-14, ADR-05) |

- **Proyecto nuevo (local):** `npx supabase db reset` aplica las migraciones y la semilla. Requiere Docker.
- **Proyecto nuevo (remoto):** `npx supabase link --project-ref <ref>` y luego `npx supabase db push --linked`.
- **Base compartida del equipo:** el esquema base ya existe. **No** se ejecuta `20261026140000_esquema_base.sql`.

### Datos de ensayo
`supabase/seed.sql` crea datos marcados «(seed)»: sucursal Peralillo, furgón de 13 m³ y 1.289 kg, 3 clientes con coordenadas y 3 pedidos.
1. Ejecutar `supabase/seed.sql` en el SQL Editor. Autoriza los correos de prueba.
2. Crear `jefe.prueba@sgdf.test` y `chofer.prueba@sgdf.test` en *Authentication → Add user*, con *Auto Confirm User*.
3. Ejecutar `supabase/seed.sql` otra vez. Crea el perfil del chofer y su ruta de hoy.
4. Para planificar esa ruta desde la aplicación, ejecutar `supabase/seed_planificar.sql`: deja los 3 pedidos sin ruta. Se puede repetir.

`supabase/seed.sql` deja pedidos con saldos variados para probar el cobro: uno sin pagos, uno con un pago parcial de oficina y uno pagado.

`supabase/seed_medicion.sql` reemplaza la ruta de hoy del chofer de prueba por una de **20 paradas con saldo**, para `npm run humo` (RNF-PERF-03). Se puede ejecutar de nuevo para repetir la medición.

`supabase/seed_limpieza.sql` borra todo lo creado por las semillas, incluidos los cobros de terreno.

> **Lista blanca de usuarios:** la base solo permite crear en Auth correos registrados antes en la tabla `usuarios`. Primero se crea el usuario en la app (*Administración → Usuarios*, con su rol) y después en *Authentication*.

## Ejecutar
```bash
npm run dev                     # desarrollo: http://localhost:3000
npm run build && npm start      # versión de producción en local
```
`http://localhost:3000/api/health` informa la versión y si la base responde.

| Rol | Pantalla de inicio | Qué puede hacer |
|---|---|---|
| Administrador | Panel | Todo, incluido **Rutas** y **Administración** |
| Jefe de Operaciones | Panel | **Rutas**: planificar, calcular, guardar, ver el avance y los **cobros de la ruta**, y **cerrar la ruta**; corregir la ubicación de clientes en el mapa |
| Chofer | **Mi ruta** | Ver su ruta del día, marcar Entregado (con **cobro**: efectivo, transferencia o sin cobro) o No entregado con motivo |

## Verificar
```bash
npm run typecheck   # TypeScript sin errores
npm run lint        # ESLint sin errores
npm test            # pruebas automáticas (Vitest)
npm run build       # build de producción
npm run test:regresion  # solo la regresión prioritaria (pruebas REG-)
npm run humo        # contra Supabase: requiere .env.local, migraciones y seed_medicion.sql
```
`npm run humo` ejecuta contra la base real los permisos de anon y del chofer, `mi_ruta_hoy`, el cobro con `marcar_parada` (incluidos los rechazos y el doble envío), la cuadratura del jefe, `guardar_ruta` y el cierre de ruta con dos sesiones simultáneas, y mide RNF-PERF-03. Deja el resultado en `docs/liberacion/humo-supabase.json`.

El CI (`.github/workflows/ci.yml`) ejecuta los cuatro pasos en cada pull request, y antes de `npm test` corre la regresión prioritaria como paso visible:

| ID | Protege | Pruebas |
|---|---|---|
| REG-01 | Marcar Fallido con motivo | `rutas.db.test.ts` (`marcar_parada`), `validar-estado.test.ts` |
| REG-02 | Privacidad de `mi_ruta_hoy` (columnas) | `rutas.db.test.ts` |
| REG-03 | Ruta única (`uq_ruta_vehiculo_fecha`, `uq_ruta_chofer_fecha`) | `rutas.db.test.ts` |
| REG-04 | Cálculo con ORS y respaldo local | `ors.test.ts`, `optimizador.test.ts` |
| REG-05 | Geocodificación que no bloquea el guardado | `geocoding.test.ts` |
| REG-06 | Cobro único y saldo correcto | `cobro.db.test.ts` |
| REG-07 | Guardado de ruta firmado y completo | `guardar-ruta.test.ts`, `guardar-ruta.db.test.ts` |
| REG-08 | Permisos por rol | `permisos.db.test.ts` |

## Forma de trabajo
- Todo cambio entra por **pull request** a `main`, con **aprobación formal (Approve) del otro integrante** y el CI en verde.
- Commits convencionales (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `ci:`).
- Versiones: `v0.2.0-rc.1` (Incremento 1), `v0.3.0-rc.1` (Incremento 2) y `v1.0.0` (final). Un tag publicado no se mueve.
- Detalle del flujo, las pruebas y las migraciones en [CONTRIBUTING.md](CONTRIBUTING.md).
- Documentación de cada incremento: [`docs/incremento-1/`](docs/incremento-1/README.md) y [`docs/incremento-2/`](docs/incremento-2/README.md).
