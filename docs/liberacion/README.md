# Versión final — Liberación y transferencia

**Versión:** `v1.0.0` · **Candidata:** `v1.0.0-rc.1`
**Equipo:** Javier Catalán · Martín Ferrada
**Parte de:** `v0.3.0-rc.1` (Incremento 2)

## Objetivo

Que una persona ajena al proyecto pueda instalar, usar y operar el sistema con la documentación del repositorio, y que el recorrido de la ruta quede completo: planificar, entregar, cobrar y cerrar.

## Alcance

| | |
|---|---|
| **Incluye** | Cierre de ruta con liquidación (PBI-14) · orden seguido (SE-02) · volumen y peso del producto (RSK-03) · DEF-16 a DEF-25 · control de salud · guías de instalación, uso y operación |
| **Posterga** | Índice de eficiencia (IEL) · ubicación por parada · medición en una jornada real · modo sin conexión |
| **Excluye** | Operación en producción · pasarela de pago · boleta electrónica · GPS continuo · reabrir una ruta cerrada |

Las razones de lo postergado están en [CONTRIBUTING.md](../../CONTRIBUTING.md#trabajo-futuro-fut-01).

## Condiciones para liberar

| ID | Condición | Evidencia |
|---|---|---|
| GATE-01 | Sin defectos bloqueantes ni altos abiertos | [defectos.md](defectos.md) |
| GATE-02 | Criterios de aceptación comprometidos en verde | [aceptacion.md](aceptacion.md) |
| GATE-03 | Regresión REG-01 a REG-08 en verde | [verificacion.md](verificacion.md) |
| GATE-04 | Permisos probados, 0 secretos y 0 vulnerabilidades altas o críticas | [aceptacion.md](aceptacion.md) y [verificacion.md](verificacion.md) |
| GATE-05 | Instalación desde cero y prueba de humo correctas | [verificacion.md](verificacion.md) |
| GATE-06 | Transferencia a un tercero aprobada, con sus hallazgos corregidos | [transferencia.md](transferencia.md) |

`v1.0.0` se crea solo si se cumplen todas. La decisión está en el [acta de liberación](acta.md).

## Documentación

| Para | Documento |
|---|---|
| Instalar | [despliegue.md](../despliegue.md) |
| Usar | [manual-usuario.md](../manual-usuario.md) |
| Operar y recuperar | [operacion.md](../operacion.md) |
| Entender y continuar | [arquitectura.md](../arquitectura.md) · [CONTRIBUTING.md](../../CONTRIBUTING.md) |
| Ver qué cambió | [RELEASE_NOTES.md](../../RELEASE_NOTES.md) |
| Seguir un requisito hasta su prueba | [trazabilidad.md](trazabilidad.md) |
