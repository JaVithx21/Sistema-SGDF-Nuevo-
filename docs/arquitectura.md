# Arquitectura

SGDF Rutas es una aplicación Next.js que guarda sus datos en Supabase y usa OpenRouteService para calcular rutas. No tiene otros servidores.

![Contenedores del sistema: Next.js, Supabase y OpenRouteService](img/contenedores.png)

| Componente | Responsabilidad |
|---|---|
| **Navegador** (React 19, Leaflet) | Pantallas, mapa y validación inmediata. No decide permisos ni montos |
| **Servidor Next.js** (App Router) | Lee los datos y ejecuta las acciones: comprueba la sesión y el rol, valida, calcula y firma la ruta |
| **Supabase** (PostgreSQL 17, Auth) | Guarda los datos, aplica permisos por fila (RLS) y ejecuta las operaciones críticas en una transacción |
| **OpenRouteService** | Ubica direcciones, ordena las paradas y dibuja el trazado. Si falla, se usa el cálculo local |

## Recorrido de los datos

| Paso | Quién | Qué ocurre |
|---|---|---|
| 1. Planificar | Jefe | `calcularRuta()` arma el problema con capacidad y horarios, consulta OpenRouteService (límite de 8 s) y **firma** el resultado |
| 2. Guardar | Jefe | `guardarRuta()` verifica la firma; `guardar_ruta()` revalida la capacidad y guarda la ruta con sus paradas |
| 3. Entregar y cobrar | Chofer | `marcar_parada()` guarda el estado de la parada, deja el pedido como entregado y registra el pago |
| 4. Revisar | Jefe | La pantalla Rutas muestra el avance y los cobros por método |
| 5. Cerrar | Jefe | `cerrar_ruta()` compara la caja con los pagos y guarda una sola liquidación |

Los pasos 2, 3 y 5 ocurren cada uno en **una transacción**: se guarda todo o no se guarda nada.

## Dónde está cada cosa

| Carpeta | Contenido |
|---|---|
| `src/app/(dashboard)` | Pantallas y acciones de la oficina |
| `src/app/(chofer)/mi-ruta` | Pantalla y acciones del chofer |
| `src/app/api/health` | Control de salud |
| `src/components` | Componentes, agrupados por módulo |
| `src/lib/rutas` | Cálculo, firma y validaciones: funciones sin acceso a la base, con sus pruebas al lado |
| `src/lib/security` | Comprobación de sesión y rol |
| `src/test/db` | Pruebas de la base en PGlite |
| `supabase/migrations` | Esquema, permisos y funciones de la base |

## Datos principales

| Tabla | Guarda | Regla que la protege |
|---|---|---|
| `pedidos`, `detalle_pedidos` | Pedido, total, pagado y saldo | Los totales los calculan triggers, no la aplicación |
| `rutas_diarias` | Fecha, vehículo, chofer, plan y estado | Una ruta por chofer y por vehículo al día |
| `ruta_paradas` | Orden, estado y motivo de cada parada | Un pedido no entregado exige motivo |
| `pagos` | Cobros de oficina y de terreno | `uq_pago_parada`: un cobro por parada |
| `liquidaciones_ruta` | Caja, kilómetros, combustible y entregas del cierre | Una por ruta; solo la escribe `cerrar_ruta()` |
| `usuarios` | Correo autorizado y rol | Sin registro aquí no se puede crear el usuario |

## Funciones de la base

| Función | Quién puede usarla | Qué garantiza |
|---|---|---|
| `mi_ruta_hoy()` | Chofer, solo su ruta | No entrega RUT, saldo total ni crédito del cliente |
| `marcar_parada()` | Chofer, solo sus paradas | Entrega, pedido y cobro en una transacción |
| `guardar_ruta()` | Administrador, gerente y jefe de operaciones | Capacidad revalidada; ruta completa o ninguna |
| `cerrar_ruta()` | Administrador y jefe de operaciones | Una sola liquidación, calculada con los pagos registrados |

Ninguna se puede ejecutar sin sesión. `liquidar_ruta` y `sync_checkpoint` son funciones heredadas: se conservan sin permiso de ejecución y la aplicación no las usa.

## Frontera de confianza

**Lo que llega del navegador no se da por cierto.** Cada operación pasa por tres controles:

1. **La pantalla** valida para avisar rápido.
2. **La acción del servidor** comprueba sesión y rol, y vuelve a validar.
3. **La base** comprueba otra vez el rol y las reglas. Es la última barrera, aunque alguien llame a la API directamente.

Dos ejemplos: el orden y los kilómetros de una ruta solo se aceptan con la firma del servidor, y el efectivo registrado en un cierre lo suma la base, nunca lo envía el navegador.

## Decisiones

| ADR | Decisión |
|---|---|
| [ADR-02](adr/ADR-02-ors-con-respaldo.md) | OpenRouteService con respaldo local |
| [ADR-03](adr/ADR-03-cobro-en-terreno.md) | Cobro registrado junto con la entrega |
| [ADR-04](adr/ADR-04-frontera-confianza-guardado.md) | Firma del cálculo y guardado en una transacción |
| [ADR-05](adr/ADR-05-cierre-de-ruta.md) | Cierre de ruta en una función de la base |

## Límites conocidos

- Un cobro por parada.
- Una ruta cerrada no se reabre desde la aplicación.
- Requiere conexión: no hay modo sin internet.
- El gerente puede guardar rutas por la API, aunque la pantalla Rutas no se le muestra (RSK-22). No puede cerrarlas.
