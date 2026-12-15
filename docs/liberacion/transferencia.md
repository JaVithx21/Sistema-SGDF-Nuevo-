# Prueba de transferencia a un tercero

Una persona que no participó en el proyecto instaló y usó la versión candidata en su computador, con su propia cuenta de Supabase y solo con la documentación del repositorio. Hizo la prueba por su cuenta: el equipo no la observó en directo y registra lo que la persona informó y las capturas que envió.

| Dato | Registro |
|---|---|
| Persona | Persona externa (no autorizó que su nombre aparezca en este registro) |
| Relación con el proyecto | Amigo de uno de los integrantes del equipo, sin participación en el desarrollo |
| Versión | `v1.0.0-rc.1` · commit `8132200` |
| Entorno | Computador propio · proyecto de Supabase propio. No informó sistema operativo, versión de Node ni navegador |
| Momento | Semana 17 |

## Resultados

La persona informó que completó los cinco puntos sin problemas, en unos 30 minutos en total. No se midieron los minutos ni las preguntas por tarea, porque la prueba no se observó en directo.

| ID | Tarea | Se aprueba si | Minutos | Preguntas que hizo | Resultado |
|---|---|---|---|---|---|
| TRF-01 | Instalar con `docs/despliegue.md` | Llega a la pantalla de ingreso sin ayuda, en 60 min o menos | Sin medición por tarea (≈ 30 en total) | Ninguna informada | Completada según la persona; llegó al ingreso y `/api/health` responde `ok` y `1.0.0` |
| TRF-02 | Cargar los datos y crear los usuarios | Entra como jefe y como chofer | Incluido en el total | Ninguna informada | Completada según la persona; las capturas muestran la sesión del jefe en Rutas y la del chofer en Mi ruta |
| TRF-03 | Planificar, entregar con cobro y cerrar la ruta | Ruta cerrada y «La caja cuadra» | Incluido en el total | Ninguna informada | Aprobada: ruta cerrada, «La caja cuadra», $65.000 de $65.000 en efectivo |
| TRF-04 | Resolver «la ruta aparece como simulada» con `docs/operacion.md` | Encuentra la causa y la corrige | Incluido en el total | Ninguna informada | Aprobada: la ruta quedó «optimizada con OpenRouteService», 78,9 km por calles |
| TRF-05 | Encontrar la versión, las pruebas y las limitaciones | Las ubica en el repositorio | Incluido en el total | Ninguna informada | Completada según la persona |

**Observación:** las capturas de la persona muestran, además de los pedidos de ensayo, datos de una instalación anterior suya (por ejemplo, un pedido «(demo)»). Por eso no prueban que haya partido de una base vacía. La instalación desde cero con una base nueva la comprobó el equipo en otro computador (Windows 11), con una cuenta de Supabase nueva ([verificacion.md](verificacion.md)).

## Hallazgos y correcciones

Cada pregunta o bloqueo se trata como una falla de la documentación o del producto.

| N.º | Tarea | Qué pasó | Corrección | Dónde |
|---|---|---|---|---|
| 1 | TRF-01 a TRF-05 | La persona no informó preguntas ni bloqueos | Sin hallazgos | — |
| 2 | TRF-02 (detectado por el equipo en las OPS) | Un usuario creado en Supabase con una contraseña de 6 caracteres no puede entrar: el ingreso exige 8 y responde «Los datos ingresados no son válidos» | La guía pide 8 caracteres o más y lo explica en *Problemas frecuentes* (DEF-25) | `docs/despliegue.md`, en este PR |

## Evidencia

| Captura | Muestra |
|---|---|
| `evidencia/trf-01-salud.png` | `/api/health` con `ok` y la versión `1.0.0` |
| `evidencia/trf-02-ingreso.png` | Pantalla de ingreso con la versión 1.0.0 |
| `evidencia/trf-02-chofer.png` | Sesión iniciada como chofer, en Mi ruta. La del jefe se ve en `trf-04` |
| `evidencia/trf-03-cierre.png` | Ruta cerrada con la caja cuadrada |
| `evidencia/trf-04-ruta.png` | Ruta optimizada después de corregir la causa |

**Confirmación de la persona receptora:** «Instale la version 1.0 / Logre completarlo sin ningun problema y me demore como 30 min / No autorizo a ocupar mi nombre» (mensaje textual)
