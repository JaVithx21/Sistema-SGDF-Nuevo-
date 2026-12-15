# REL-01 · Acta de transferencia y liberación

| Dato | Registro |
|---|---|
| Producto | SGDF — Módulo de Rutas de Entrega |
| Versión | `v1.0.0`, a partir de la candidata `v1.0.0-rc.1` |
| Persona receptora | Persona externa (no autorizó que su nombre aparezca) |
| Momento | Semana 17 |

## Condiciones de liberación

| ID | Condición | Evidencia | Estado |
|---|---|---|---|
| GATE-01 | Sin defectos bloqueantes ni altos abiertos | [defectos.md](defectos.md) | Cumple: DEF-16 a DEF-25 cerrados, ninguno abierto |
| GATE-02 | Criterios de aceptación comprometidos en verde | [aceptacion.md](aceptacion.md) | Cumple |
| GATE-03 | REG-01 a REG-08 en verde | [verificacion.md](verificacion.md) | Cumple: 73 de 73 |
| GATE-04 | Permisos probados, 0 secretos y 0 vulnerabilidades altas o críticas | [verificacion.md](verificacion.md) | Cumple: humo 22 de 22 y `npm audit` en 0 |
| GATE-05 | Instalación desde cero y prueba de humo correctas | [verificacion.md](verificacion.md) | Cumple: clon limpio, instalación del equipo con una base nueva y humo 22 de 22 |
| GATE-06 | Transferencia aprobada, con sus hallazgos corregidos | [transferencia.md](transferencia.md) | Cumple con observaciones: la persona completó el recorrido y no informó hallazgos, pero la prueba no se observó en directo y sus capturas no muestran una base vacía |

## Limitaciones aceptadas

- Instalación local con datos de ensayo: no autoriza la operación en producción.
- Sin medición en una jornada real de reparto (RSK-19).
- Una ruta cerrada no se reabre desde la aplicación (RSK-20).
- Volver a una versión anterior no revierte la base (RSK-21).
- El IEL, la ubicación por parada y el modo sin conexión quedan como trabajo futuro (FUT-01).

## Decisión

**LIBERAR CON RESTRICCIONES**

Motivo: GATE-01 a GATE-05 se cumplen, y la persona externa completó el recorrido sobre la candidata sin hallazgos. La restricción es que esa transferencia no se observó por tarea ni partió de una base vacía; la instalación desde cero la comprobó el equipo.

| Responsable | Rol |
|---|---|
| Javier Catalán | Equipo de desarrollo |
| Martín Ferrada | Equipo de desarrollo |
| Persona externa (no autorizó su nombre) | Persona receptora |

Esta acta es una decisión del equipo. No representa la evaluación del docente.
