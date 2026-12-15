# Trazabilidad: de la necesidad a la prueba

| Necesidad o hallazgo | Requisito | Aceptación | Prueba | Versión |
|---|---|---|---|---|
| Clientes sin coordenadas (EV-03) | RF-01 · PBI-01, PBI-01.1 | AC-01, AC-COORD-01 | REG-05, `coordenadas.test.ts` | v1.0.0 |
| Planificación manual de 30 a 45 min, con capacidad y horarios (EV-01, EV-02) | PBI-02, PBI-04, PBI-05 | AC-02, AC-05, AC-06-error | REG-03, REG-04 | v1.0.0 |
| Orden y estado de cada entrega (EV-04, EV-05) | PBI-03 | AC-03, AC-REG-01 | REG-01, REG-02 | v1.0.0 |
| Cobro reconstruido por WhatsApp (OBS-10) | PBI-11.1, PBI-11.2 | AC-COB-01 a 06 | REG-06, `cobro.db.test.ts` | v1.0.0 |
| Permisos abiertos (OBS-12, OBS-13) | DEF-09, DEF-10 | AC-SEC-01 a 03 | REG-08, `permisos.db.test.ts` | v1.0.0 |
| Ruta guardada sin verificar (OBS-16) | DEF-14, DEF-15 | AC-02-guardado | REG-07, `guardar-ruta.test.ts` | v1.0.0 |
| La ruta no se podía cerrar (REV-F1) | PBI-14, DEF-21 | AC-LIQ-01 a 06 | `cierre.db.test.ts`, `npm run humo` | v1.0.0 |
| Un pedido entregado se podía anular (REV-F2) | DEF-18 | GATE-01 | `cierre.db.test.ts` | v1.0.0 |
| Nadie ajeno había instalado el producto (REV-F3, REV-F5) | DEF-19, RNF-OPE-01 | GATE-05, GATE-06 | `instalacion.db.test.ts`, DEP-01 y TRF-01 a 05 | v1.0.0 |
| Dependencias vulnerables (REV-F4) | DEF-16, DEF-17 | GATE-04 | `npm audit`, `csv.test.ts` | v1.0.0 |
| Operación sin procedimiento (REV-F6) | DOC-01 | TRF-04 | `route.test.ts`, OPS-01 a OPS-04 | v1.0.0 |
| No se sabía si el chofer sigue el orden (REV-F7) | RF-15 · PBI-14 | SE-02 | `cierre.db.test.ts` | v1.0.0 |
| La capacidad no protegía con productos nuevos (REV-F8) | RSK-03 | AC-02-límite | `medidas.test.ts`, `optimizador.test.ts` | v1.0.0 |

**Siglas:** EV evidencia del levantamiento · OBS observación de una defensa · REV-F hallazgo de la revisión final del equipo · RF requisito funcional · PBI ítem del backlog · AC criterio de aceptación · DEF defecto · RSK riesgo · REG regresión · TRF transferencia · OPS operación · GATE condición para liberar.
