# Verificación de la candidata

Resultados sobre `v1.0.0-rc.1`, commit `8132200`.

## Integración continua

| Dato | Registro |
|---|---|
| Ejecución | [Actions 49647548132](https://github.com/JaVithx21/Sistema-SGDF-Nuevo-/actions/runs/49647548132) |
| Pruebas | 380 de 380 |
| Regresión prioritaria (REG-01 a REG-08) | 73 de 73 |

## DEP-01 · Clon limpio

| Paso | Resultado |
|---|---|
| `git describe --tags` | `v1.0.0-rc.1` |
| `npm ci` | 477 paquetes, sin errores |
| `npm run typecheck` y `npm run lint` | Sin errores |
| `npm test` | 380 de 380 |
| `npm run build` | Sin errores |
| `npm audit` | 0 vulnerabilidades |
| `/api/health` | 200 · `{"estado":"ok","version":"1.0.0","baseDatos":"disponible"}` |

Entorno: Windows 10 · Node 24.12.0 · base del equipo. La instalación con una base nueva se comprueba en [TRF-01](transferencia.md).

**Instalación con una base nueva (equipo):** Martín Ferrada instaló `v1.0.0-rc.1` desde cero en otro computador (Windows 11) con una cuenta de Supabase nueva, siguiendo [despliegue.md](../despliegue.md), y completó el recorrido. Antes, durante M2, la guía se siguió en un proyecto de Supabase nuevo en Linux: las 7 migraciones se aplicaron sin errores y la prueba detectó que `db push` necesitaba `--linked`, corrección que ya está en la guía.

## SMOKE-01 · Prueba contra Supabase

Resultado completo en [humo-supabase.json](humo-supabase.json).

| Dato | Registro |
|---|---|
| Verificaciones correctas | 22 de 22 |
| RNF-PERF-03: registrar una entrega con cobro (meta p95 ≤ 2 s) | mediana 201 ms · p95 212 ms |
| RNF-CONF-03: dos cierres simultáneos | 1 liquidación |

## ACC-01 · Accesibilidad

| Pantalla | Lighthouse (meta ≥ 90) |
|---|---|
| Login | 100 |
| Rutas | 96. Falta contraste en dos textos del menú lateral: el rol del usuario y «Cerrar Sesión» |
| Mi ruta | 100 |

| Recorrido solo con teclado | Resultado |
|---|---|
| Registrar una entrega con cobro | Correcto, con el foco visible en cada control |
| Cerrar una ruta | Correcto: efectivo, kilómetros, litros, confirmación y cierre |

## OPS · Fallas y recuperación

Pasos en [operacion.md](../operacion.md).

| ID | Falla provocada | Señal observada | Recuperación | Resultado |
|---|---|---|---|---|
| OPS-01 | Se quitó `ORS_API_KEY` | «Ruta simulada (respaldo local)» con el motivo «No hay API key de OpenRouteService configurada»; 95 km en línea recta | Clave restituida y ruta recalculada | Correcto: «Ruta optimizada con OpenRouteService», 78,9 km por calles |
| OPS-02 | URL de Supabase incorrecta | `/api/health` → 503 · `{"estado":"degradado","version":"1.0.0","baseDatos":"no disponible"}`, sin mostrar la URL | URL corregida y build repetido | Correcto: 200 · `{"estado":"ok","version":"1.0.0","baseDatos":"disponible"}` |
| OPS-03 | Datos de ensayo alterados | 3 pedidos `entregado`, saldos 0, 0 y 0 | Semillas ejecutadas de nuevo | 3 pedidos `pendiente`, saldos 40000, 25000 y 0; los usuarios de *Authentication* se conservan |
| OPS-04 | Vuelta a `v0.3.0-rc.1` sobre la base nueva | Entrega registrada: 1 de 3 paradas, con cobro de $40.000 en efectivo. `/api/health` no existe en esa versión | Regreso a la candidata | Correcto: `/api/health` 200 con `1.0.0` y la entrega sigue registrada en Mi ruta |

Entorno: Linux (CachyOS) · Node 26.13.1 · proyecto de Supabase nuevo, distinto de la base del equipo, creado con [despliegue.md](../despliegue.md). Las capturas de la falla y de la recuperación se entregaron al equipo para el informe.

**Hallazgo durante las OPS:** los usuarios de prueba, creados con una contraseña de 6 caracteres, no podían entrar. El ingreso exige al menos 8 (`src/validators/auth.ts`), Supabase acepta 6 y la guía no lo indicaba. Se registró como DEF-25 y se corrigió la guía (ver [defectos.md](defectos.md)).
