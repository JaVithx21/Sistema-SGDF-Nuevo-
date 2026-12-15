# Defectos, riesgos y limitaciones de la versión final

## Defectos corregidos

DEF-16 a DEF-22 se encontraron al revisar `v0.3.0-rc.1`; DEF-23 y DEF-24, al preparar el manual de usuario. Los defectos DEF-01 a DEF-15 están en los incrementos anteriores.

| ID | Defecto | Severidad | Estado | Corrección y prueba |
|---|---|---|---|---|
| DEF-16 | `next` 16.2.3 con una vulnerabilidad crítica | Alta | Cerrado | `fix/dependencias`: Next.js 16.5.1 · `npm audit` |
| DEF-17 | `xlsx` con una vulnerabilidad alta sin corrección publicada en npm | Media | Cerrado | `fix/dependencias`: reporte en CSV · `csv.test.ts` |
| DEF-18 | Entregada la parada, el pedido seguía pendiente: la oficina podía anularlo y el stock volvía al inventario | Bloqueante | Cerrado | `feat/cierre-ruta-db`: `marcar_parada()` actualiza el pedido en la misma transacción · prueba DEF-18 |
| DEF-19 | En una base nueva ningún usuario podía entrar a Rutas | Bloqueante | Cerrado | `feat/cierre-ruta-db`: jefe de prueba en `seed.sql` · prueba DEF-19 |
| DEF-20 | El botón para avanzar un pedido guardaba `confirmado`, estado que la base rechaza, y la pantalla no lo informaba | Media | Cerrado | `fix/pedidos-y-productos`: estados válidos y error visible · `cambiar-estado.test.ts` |
| DEF-21 | `liquidar_ruta` leía tablas que la aplicación no llena y sobrescribía cierres; la tabla admitía escritura directa por la API | Alta | Cerrado | `feat/cierre-ruta-db`: `cerrar_ruta()` y tabla sin escritura directa (ADR-05) · AC-LIQ-04 y AC-LIQ-06 |
| DEF-22 | Una función del esquema asignaba administrador a un correo fijo | Baja | Cerrado | `feat/cierre-ruta-db`: regla eliminada · prueba DEF-22 |
| DEF-23 | OpenRouteService retiró su dirección anterior el 24-11-2026 y respondía 410: las rutas salían «simuladas» y no se ubicaban direcciones nuevas | Alta | Cerrado | `fix/openrouteservice`: direcciones nuevas del proveedor · `ors.test.ts` y `geocoding.test.ts` |
| DEF-24 | El ingreso mostraba una versión fija, «v2.4.0», distinta de la publicada | Baja | Cerrado | `fix/openrouteservice`: se lee de `package.json` |
| DEF-25 | La guía permitía crear usuarios con cualquier contraseña: Supabase acepta 6 caracteres, pero el ingreso exige 8 y responde «Los datos ingresados no son válidos». Detectado en las OPS sobre `v1.0.0-rc.1` | Media | Cerrado | `docs/liberacion`: `despliegue.md` pide 8 caracteres o más y lo explica en *Problemas frecuentes* |

## Riesgos residuales

| ID | Riesgo | Impacto | Tratamiento |
|---|---|---|---|
| RSK-01 | OpenRouteService gratuito permite 50 optimizaciones al día | Medio | Respaldo local con aviso «simulada». Si el proveedor cambia su dirección otra vez (DEF-23), el procedimiento está en `docs/operacion.md` |
| RSK-03 | Un producto sin volumen ni peso propios hace que se subestime la carga | Bajo | Campos en el formulario y aviso al planificar |
| RSK-12 | El equipo comparte una sola base de desarrollo | Bajo | La versión final se instala en una base propia |
| RSK-19 | Validado con datos de ensayo, no en una jornada real | Medio | Declarado. Trabajo futuro |
| RSK-20 | Una ruta cerrada no se reabre desde la aplicación | Medio | Confirmación antes de cerrar y corrección manual en `docs/operacion.md` |
| RSK-21 | Volver a una versión anterior no revierte las migraciones | Medio | Documentado; las migraciones conservan lo que usa la versión anterior |
| RSK-22 | La base permite que el gerente guarde rutas por la API, aunque la pantalla no se le muestra | Bajo | Aceptado. No puede cerrar rutas |

## Limitaciones

Están en las [notas de versión](../../RELEASE_NOTES.md#limitaciones-conocidas).
