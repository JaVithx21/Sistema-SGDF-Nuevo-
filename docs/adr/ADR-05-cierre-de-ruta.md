# ADR-05 — Cierre de ruta en una función de la base

**Estado:** Aceptada

## Contexto

PBI-14 pide que el jefe cierre la ruta cuando vuelve el furgón: compara el efectivo recibido con los cobros registrados y anota kilómetros y combustible reales. Debe existir **una sola liquidación por ruta**, aunque dos personas cierren al mismo tiempo, y no debe cambiar después.

El esquema heredado trae `liquidar_ruta`, pero lee `checkpoints` y `checkpoint_pagos`, tablas que la aplicación no llena, y sobrescribe un cierre anterior (DEF-21).

## Alternativas

- **(a) Reutilizar `liquidar_ruta`:** la caja siempre daría 0, porque los cobros están en `pagos` (ADR-03), y un segundo cierre borraría el primero.
- **(b) Calcular en la aplicación y guardar por separado:** la liquidación y el estado de la ruta serían dos escrituras. Una falla entre ambas deja la ruta a medias, y dos cierres simultáneos podrían leer la ruta abierta.
- **(c) Crear `cerrar_ruta()`**, que bloquea la ruta, valida, calcula desde `pagos` y guarda en una transacción.

## Decisión

Alternativa **(c)**:
- `cerrar_ruta(p_ruta_id, p_efectivo_recibido, p_km_reales, p_litros, p_nota)` exige el rol de administrador o jefe de operaciones.
- Bloquea la fila de la ruta con `FOR UPDATE`: el segundo cierre espera, y al continuar encuentra la ruta ya cerrada.
- Rechaza rutas con paradas pendientes, y exige una observación si la caja no cuadra.
- `liquidaciones_ruta` queda sin política de escritura: solo la función la llena.

Implementación: `supabase/migrations/20261215100000_cierre_ruta.sql` y `src/app/(dashboard)/rutas/actions.ts` (`cerrarRuta`).

## Consecuencias

- **La caja se compara con los pagos registrados**, no con un total enviado por el navegador.
- **Una liquidación por ruta:** lo comprueban AC-LIQ-04 con 20 cierres repetidos en CI, y la prueba de humo con dos sesiones simultáneas contra Supabase.
- **Un cierre no se reabre desde la aplicación** (RSK-20). La corrección la hace un administrador de la base y está descrita en `docs/operacion.md`.
- **SE-02 se mide sin GPS:** se guarda el porcentaje de paradas marcadas en el orden planificado. No se registra la ubicación del chofer.
- El IEL queda fuera: su componente de tiempo está fijo en 1,0 en la función heredada, así que el índice no reflejaría la operación.

## Revisar cuando

- La operación necesite reabrir rutas o cerrarlas por tramos.
- Una ruta tenga más de un chofer o más de un vehículo.
- Se mida el tiempo real de cada parada, lo que permitiría calcular el IEL.
