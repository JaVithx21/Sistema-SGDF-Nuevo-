# Aceptación de la versión final

«En CI» significa que una prueba automática, con el ID del criterio en su nombre, se ejecuta en cada pull request y debe pasar para integrar.

## Cierre de ruta (PBI-14)

| ID | Dado / Cuando / Entonces | Resultado | Evidencia |
|---|---|---|---|
| AC-LIQ-01 | Todas las paradas marcadas y el efectivo coincide → 1 liquidación, diferencia $0 y ruta completada | Pasa en CI | `cierre.db.test.ts` · `cerrar-ruta.test.ts` |
| AC-LIQ-02 | El efectivo no coincide → sin observación se rechaza; con observación se guarda la diferencia | Pasa en CI | `cierre.db.test.ts` · `validar-cierre.test.ts` |
| AC-LIQ-03 | Quedan paradas pendientes → se rechaza con la cantidad y nada cambia | Pasa en CI | `cierre.db.test.ts` |
| AC-LIQ-04 | Doble envío o cierres repetidos → 1 liquidación, con los datos del primero | Pasa en CI (20 repeticiones) | `cierre.db.test.ts` · dos sesiones simultáneas en `npm run humo` |
| AC-LIQ-05 | Efectivo negativo, kilómetros o litros en 0 → se rechaza y nada cambia | Pasa en CI | `cierre.db.test.ts` · `validar-cierre.test.ts` |
| AC-LIQ-06 | Chofer, vendedor o sin sesión → permiso denegado | Pasa en CI | `cierre.db.test.ts` |
| SE-02 | Se guarda el porcentaje de paradas marcadas en el orden planificado | Pasa en CI | `cierre.db.test.ts` |

## Criterios de los incrementos anteriores

Siguen vigentes y se ejecutan en el mismo CI.

| Criterios | Qué comprueban | Evidencia |
|---|---|---|
| AC-01, AC-COORD-01 | Ubicación del cliente por dirección o en el mapa; si la búsqueda falla, el cliente se guarda igual | `geocoding.test.ts` · `coordenadas.test.ts` |
| AC-02 (feliz, límite, error) | Ruta con capacidad y horarios; lo que no cabe queda sin asignar; respaldo si falla el servicio externo | `ors.test.ts` · `optimizador.test.ts` |
| AC-02-guardado | Una ruta alterada en el navegador se rechaza | `firma.test.ts` · `guardar-ruta.test.ts` · `guardar-ruta.db.test.ts` |
| AC-03, AC-REG-01 | El chofer ve solo su ruta; estado y motivo persisten | `rutas.db.test.ts` · `validar-estado.test.ts` |
| AC-05, AC-06-error | Trazado con respaldo en línea recta; una ruta por chofer y vehículo al día | `ors.test.ts` · `rutas.db.test.ts` |
| AC-COB-01 a 06 | Cobro total, parcial o sin cobro; inválidos rechazados; un pago aunque se repita el envío | `cobro.db.test.ts` · `marcar-parada.test.ts` · `validar-cobro.test.ts` |
| AC-SEC-01 a 03 | El chofer y los usuarios sin sesión no acceden a datos ni funciones de la oficina | `permisos.db.test.ts` · `acciones-con-rol.test.ts` |

Detalle de cada uno: [Incremento 1](../incremento-1/aceptacion.md) e [Incremento 2](../incremento-2/aceptacion.md).

## Regresión prioritaria

`npm run test:regresion`, con un paso propio en el CI.

| ID | Protege |
|---|---|
| REG-01 | No entregado con motivo |
| REG-02 | Privacidad de Mi ruta |
| REG-03 | Una ruta por chofer y por vehículo al día |
| REG-04 | Cálculo con OpenRouteService y respaldo local |
| REG-05 | El cliente se guarda aunque falle la búsqueda de su ubicación |
| REG-06 | Cobro único y saldo correcto |
| REG-07 | Guardado de ruta firmado y completo |
| REG-08 | Permisos por rol |

## Atributos de calidad

| ID | Condición | Meta | Cómo se verifica |
|---|---|---|---|
| RNF-PERF-02 | Calcular una ruta con OpenRouteService | ≤ 10 s | 6,1 s con 4 paradas, una medición en `v0.3.0-rc.1` ([validación](../incremento-2/validacion.md)) |
| RNF-PERF-03 | Registrar una entrega con cobro, 20 repeticiones contra Supabase | p95 ≤ 2 s | `npm run humo` |
| RNF-CONF-02 | 50 envíos repetidos del mismo cobro | 1 pago | En CI |
| RNF-CONF-03 | Dos cierres simultáneos de la misma ruta | 1 liquidación | `npm run humo` |
| RNF-INT-01 | Pedidos después de cobros | Pagado = suma de pagos; saldo ≥ 0 | En CI y `npm run humo` |
| RNF-INT-02 | Falla a mitad del guardado de una ruta | 0 rutas y 0 paradas a medias | En CI |
| RNF-SEG-02 | Chofer y usuario sin sesión contra tablas y funciones | 0 filas ajenas y 0 ejecuciones | En CI |
| RNF-OPE-01 | Instalación por un tercero, con la guía | ≤ 60 min sin ayuda | Prueba de transferencia |
| RNF-ACC-01 | Login, Rutas y Mi ruta | Lighthouse ≥ 90; cobro y cierre solo con teclado | Medición sobre la candidata |

Los resultados que se miden sobre la candidata se registran en el acta de liberación.
