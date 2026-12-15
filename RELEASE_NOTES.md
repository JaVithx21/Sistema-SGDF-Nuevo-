# Notas de versión

## v1.0.0 — Versión final

Cierra el recorrido completo de una ruta de entrega: **ubicar → planificar → entregar → cobrar → cerrar**.

### Novedades
- **Cierre de ruta.** Al volver el furgón, el jefe registra efectivo, kilómetros y litros. El sistema compara la caja con los cobros del chofer y guarda una sola liquidación por ruta (PBI-14).
- **Orden seguido.** La liquidación muestra qué porcentaje de las paradas siguió el orden planificado, sin usar GPS (SE-02).
- **Volumen y peso** en el formulario de producto, para que la ruta controle mejor la capacidad del furgón (RSK-03).
- **Control de salud** en `/api/health`, con la versión y el estado de la base.
- **Accesibilidad:** uso con teclado en el cobro y el cierre, mayor contraste y mensajes que no dependen del color.
- **Documentación** de instalación, uso, operación y arquitectura.

### Correcciones

| ID | Qué cambia |
|---|---|
| DEF-16 | Next.js actualizado a 16.5.1: se corrige una vulnerabilidad crítica |
| DEF-17 | Se quita `xlsx`, con una vulnerabilidad sin corrección publicada. El reporte del Panel se descarga en CSV, que Excel abre directamente |
| DEF-18 | Al marcar una entrega, el pedido también queda entregado. Antes se podía anular después de entregado |
| DEF-19 | Una instalación nueva incluye un jefe de operaciones de prueba. Antes nadie podía entrar a Rutas |
| DEF-20 | El botón para avanzar un pedido funciona y, si algo falla, la pantalla lo informa |
| DEF-21 | Las liquidaciones no se pueden modificar por la API ni sobrescribir |
| DEF-22 | Se elimina una regla que asignaba administrador a un correo fijo |
| DEF-23 | Se actualizan las direcciones de OpenRouteService, que retiró las anteriores el 24-11-2026. La misma clave sigue funcionando |
| DEF-24 | El ingreso muestra la versión instalada |
| DEF-25 | La guía de instalación indica que la contraseña necesita 8 caracteres o más. Antes se podía crear un usuario que no lograba ingresar |

### Requisitos
Node.js 20.9 o superior y un proyecto de Supabase. La clave de OpenRouteService es opcional.
Instalación: [docs/despliegue.md](docs/despliegue.md).

### Actualizar desde v0.3.0-rc.1
1. Respaldar la base ([docs/operacion.md](docs/operacion.md)).
2. Aplicar `supabase/migrations/20261215100000_cierre_ruta.sql`.
3. `git checkout v1.0.0`, `npm ci`, `npm run build` y `npm start`.

La migración se puede aplicar antes que el código: la versión anterior sigue registrando entregas. Los pedidos de entregas anteriores pasan a `entregado`.

### Limitaciones conocidas
- Verificada en una instalación local con datos de ensayo. No se ha medido en una jornada real de reparto.
- Una ruta cerrada no se puede reabrir desde la aplicación.
- Un cobro por parada.
- Requiere conexión a internet.
- Con el plan gratuito de OpenRouteService, hasta 50 cálculos de ruta al día. Después se usa el cálculo local, identificado como «simulada».
- Volver a una versión anterior no revierte la base de datos.
- El build muestra un aviso porque Next.js renombrará `middleware` a `proxy`. No afecta el funcionamiento.

## v0.3.0-rc.1 — Incremento 2
Cobro en terreno, resumen de cobros para el jefe, corrección de ubicaciones en el mapa, permisos por rol y guardado de rutas firmado y en una transacción. Detalle en [docs/incremento-2](docs/incremento-2/README.md).

## v0.2.0-rc.1 — Incremento 1
Cálculo de rutas con capacidad y horarios, y Mi ruta con el estado de cada entrega. Detalle en [docs/incremento-1](docs/incremento-1/README.md).
