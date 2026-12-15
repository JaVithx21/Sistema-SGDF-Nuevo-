# Guía de operación y recuperación

Para quien mantiene funcionando el sistema. Cada situación indica la señal, la causa, los pasos y cómo confirmar que quedó resuelta.

## Revisión rápida

| Qué revisar | Cómo | Estado normal |
|---|---|---|
| Aplicación y base | `http://localhost:3000/api/health` | `"estado": "ok"`, código 200 |
| Versión instalada | El campo `version` de esa respuesta, o `git describe --tags` | La versión publicada |
| Registros de la aplicación | Ventana donde se ejecuta `npm start` | Sin líneas `[rutas]` ni `[salud]` repetidas |
| Registros de la base | Supabase → *Logs* | Sin errores repetidos |

## OPS-01 · La ruta aparece como «simulada»

| | |
|---|---|
| **Señal** | Al calcular, la ruta dice «Ruta simulada (respaldo local)» y explica el motivo |
| **Impacto** | Se puede seguir trabajando. El orden respeta la capacidad del furgón, pero no garantiza los horarios, y la distancia es en línea recta |

El aviso indica la causa:

| El aviso dice | Qué hacer |
|---|---|
| «No hay API key de OpenRouteService configurada» | Completar `ORS_API_KEY` en `.env.local` y reiniciar con `npm start` |
| «OpenRouteService rechazó el token (401/403)» | Revisar la clave y la cuota diaria en [account.heigit.org](https://account.heigit.org), y corregirla |
| «no respondió en 8 segundos» | Esperar unos minutos y volver a calcular |
| «Alguna dirección queda a más de 350 m de una calle» | Corregir la ubicación del cliente en el mapa (Clientes → Editar) |
| «OpenRouteService devolvió un error», y la consola muestra `respondió 410` o `respondió 404` | El proveedor cambió la dirección de su servicio, como ocurrió el 24-11-2026 (DEF-23). Revisar sus avisos en [ask.openrouteservice.org](https://ask.openrouteservice.org) y actualizar las direcciones en `src/lib/rutas/ors.ts` y `src/lib/geocoding.ts` |
| «OpenRouteService devolvió un error», con otro código | Revisar la cuota: el plan gratuito permite 50 optimizaciones al día. Se renueva al día siguiente |

**Confirmación:** al volver a calcular, la ruta dice «Ruta optimizada con OpenRouteService».

## OPS-02 · La base de datos no responde

| | |
|---|---|
| **Señal** | `/api/health` responde 503 y `"baseDatos": "no disponible"`; las pantallas muestran errores al guardar |
| **Impacto** | No se puede trabajar. Nada se guarda a medias: cada operación se completa entera o no se hace |

1. Abrir el proyecto en Supabase. Si está **pausado** por inactividad, presionar *Restore* y esperar.
2. Revisar [status.supabase.com](https://status.supabase.com).
3. Si el proyecto está activo, comprobar `NEXT_PUBLIC_SUPABASE_URL` en `.env.local`.
4. Si se corrigió la URL o la clave pública, **volver a construir**: `npm run build` y `npm start`. Reiniciar no basta, porque esos valores quedan fijos en el build.

**Confirmación:** `/api/health` responde 200 y `"estado": "ok"`.

## OPS-03 · Restaurar los datos de ensayo

| | |
|---|---|
| **Señal** | Los pedidos o saldos de prueba no coinciden con los de la guía |
| **Impacto** | Solo afecta a los datos marcados «(seed)» |

Para repetir solo el recorrido, en *SQL Editor* ejecutar `supabase/seed_planificar.sql`.

Para dejar todo como recién instalado:
1. `supabase/seed_limpieza.sql`
2. `supabase/seed.sql`
3. `supabase/seed_planificar.sql`

Los usuarios de *Authentication* no se borran, así que no hay que crearlos de nuevo.

**Confirmación:** la última consulta muestra 3 pedidos `pendiente`, con saldos de 40000, 25000 y 0.

## OPS-04 · La versión nueva falla

| | |
|---|---|
| **Señal** | `npm run humo` termina con errores o una función que antes servía dejó de hacerlo |
| **Impacto** | Depende de la falla |

1. Anotar el error y la versión.
2. Detener la aplicación con `Ctrl + C` y volver a la versión anterior:
   ```bash
   git checkout v0.3.0-rc.1
   npm ci
   npm run build
   npm start
   ```
3. Entrar como chofer y marcar una entrega para comprobar que funciona.
4. Para volver a la versión actual, repetir con `git checkout v1.0.0`.

**Límite:** volver a una versión anterior del código **no revierte la base de datos**. Las migraciones se conservan. La versión anterior sigue registrando entregas y cobros, pero no tiene la pantalla de cierre de ruta. `/api/health` tampoco existe en ella.

## Corregir una ruta cerrada con un dato equivocado

La aplicación no permite reabrir una ruta cerrada, para que la caja no se pueda alterar después. Si el jefe ingresó mal los kilómetros, los litros o el efectivo, un administrador de la base puede anular el cierre en *SQL Editor*, reemplazando `123` por el número de la ruta:

```sql
BEGIN;
-- 1. Dejar constancia de lo que se borra: copiar este resultado
SELECT * FROM liquidaciones_ruta WHERE ruta_id = 123;
-- 2. Quitar el cierre y devolver la ruta a su estado anterior
DELETE FROM liquidaciones_ruta WHERE ruta_id = 123;
UPDATE rutas_diarias SET estado = 'planificada' WHERE id = 123 AND estado = 'completada';
COMMIT;
```

Después, el jefe cierra la ruta de nuevo desde la pantalla y explica la corrección en la observación. Las entregas y los cobros no cambian.

## Respaldo y restauración

| Opción | Cómo | Requisito |
|---|---|---|
| Respaldo completo | `npx supabase db dump -f esquema.sql` y `npx supabase db dump --data-only -f datos.sql` | Proyecto enlazado (`supabase link`) y Docker en ejecución |
| Exportar una tabla | Supabase → *Table Editor* → tabla → *Export data* | Ninguno |

- Respaldar antes de aplicar una migración nueva. El plan gratuito de Supabase no incluye respaldos automáticos descargables.
- Los archivos contienen datos personales de clientes: guardarlos en un lugar privado y nunca en el repositorio.
- Para restaurar, crear un proyecto nuevo, aplicar las migraciones ([despliegue](despliegue.md), paso 3) y ejecutar `datos.sql`. El respaldo no incluye las contraseñas de los usuarios: hay que crearlos de nuevo en *Authentication*.

## Usuarios

- **Agregar:** registrar el correo y el rol en la aplicación (*Administración → Usuarios*, con un administrador) y después crear el usuario en Supabase → *Authentication*. En el orden inverso, la base lo rechaza.
- **Primer administrador:** en una instalación nueva no existe. Se autoriza en *SQL Editor* antes de crearlo en *Authentication*:
  ```sql
  INSERT INTO usuarios (email, nombre, rol) VALUES ('correo@ejemplo.cl', 'Nombre', 'admin');
  ```
- **Chofer nuevo:** además del usuario, necesita un perfil con vehículo asignado (*Administración → Choferes*).

## Verificar contra la base real

`npm run humo` prueba los permisos, los cobros y el cierre de ruta contra Supabase, con los roles reales.

1. Completar `HUMO_CHOFER_*` y `HUMO_JEFE_*` en `.env.local` con los usuarios de prueba.
2. Ejecutar `supabase/seed_medicion.sql` en *SQL Editor*. Crea una ruta de 20 paradas.
3. Ejecutar `npm run humo`. El resultado queda en `docs/liberacion/humo-supabase.json`.

Usarlo solo en una base de ensayo: registra cobros y cierra una ruta.
