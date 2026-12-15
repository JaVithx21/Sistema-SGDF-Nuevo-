# Guía de instalación desde cero

Instala SGDF Rutas en un computador, conectado a un proyecto de Supabase propio y nuevo. No se necesita nada del equipo que lo desarrolló: ni su base de datos ni sus claves.

**Tiempo estimado:** hasta 60 minutos. **Costo:** ninguno, todos los servicios tienen plan gratuito.

Cada paso indica qué hacer, qué resultado esperar y cómo comprobarlo. Si algo no coincide, revisa [Problemas frecuentes](#problemas-frecuentes) antes de seguir.

## 1. Requisitos

| Qué | Para qué | Cómo comprobarlo |
|---|---|---|
| Node.js 20.9 o superior, con npm ([nodejs.org](https://nodejs.org)) | Construir y ejecutar la aplicación | `node --version` |
| Git ([git-scm.com](https://git-scm.com)) | Descargar el código | `git --version` |
| Cuenta en [Supabase](https://supabase.com) | Base de datos y usuarios | Puedes entrar al panel |
| Clave de [OpenRouteService](https://account.heigit.org) (opcional) | Calcular rutas por calles reales | Sin ella la ruta se calcula igual, marcada como «simulada» |

Se necesita conexión a internet durante la instalación y el uso. Los comandos funcionan en PowerShell, macOS y Linux.

## 2. Descargar el código

```bash
git clone https://github.com/JaVithx21/Sistema-SGDF-Nuevo-.git
cd Sistema-SGDF-Nuevo-
git tag --list "v1*"
git checkout v1.0.0
```

`git tag --list "v1*"` muestra las versiones disponibles. Si te indicaron otra, por ejemplo una candidata `v1.0.0-rc.1`, úsala en `git checkout`.

**Resultado esperado:** Git avisa que estás en «detached HEAD». Es normal: significa que estás en una versión fija.
**Comprobación:** `git describe --tags` muestra la versión elegida.

## 3. Crear la base de datos

1. En Supabase, crea un proyecto con **New project**. Guarda la **contraseña de la base**: se pide más adelante.
2. Espera a que el proyecto termine de crearse.
3. Copia el identificador del proyecto (*Project Settings → General → Project ID*).
4. Ejecuta, dentro de la carpeta del código:

```bash
npx supabase login
npx supabase link --project-ref <identificador-del-proyecto>
npx supabase db push --linked
```

- `login` abre el navegador para autorizar el acceso.
- `link` y `db push` pueden pedir la contraseña de la base.
- `--linked` es necesario: sin esa opción, las versiones recientes de la CLI aplican las migraciones a una base local y no a tu proyecto. Si avisa que `--linked` está obsoleto, se puede ignorar.
- `db push` muestra la lista de migraciones y pide confirmar.

**Resultado esperado:** se aplican las 7 migraciones de `supabase/migrations/`.
**Comprobación:** en *Table Editor* aparecen tablas como `pedidos`, `rutas_diarias` y `liquidaciones_ruta`.

> **Alternativa sin la línea de comandos:** en *SQL Editor*, pega y ejecuta cada archivo de `supabase/migrations/`, uno por uno y **en orden de nombre**.

## 4. Cargar los datos de ensayo y crear los usuarios

La base solo permite crear usuarios cuyo correo ya esté autorizado, por eso el orden importa.

1. En *SQL Editor*, pega y ejecuta el contenido de `supabase/seed.sql`. Autoriza los dos correos de prueba.
2. En *Authentication → Users → Add user → Create new user*, crea estos dos usuarios con una contraseña de **8 caracteres o más** y la opción **Auto Confirm User** marcada. Supabase acepta contraseñas más cortas, pero la aplicación no las deja entrar:

   | Correo | Rol |
   |---|---|
   | `jefe.prueba@sgdf.test` | Jefe de operaciones |
   | `chofer.prueba@sgdf.test` | Chofer |

3. Ejecuta `supabase/seed.sql` **otra vez**. Ahora crea el perfil del chofer.
4. Ejecuta `supabase/seed_planificar.sql`. Deja los 3 pedidos listos para planificar una ruta.

**Resultado esperado:** la última consulta muestra 3 pedidos `pendiente`, con saldos de 40000, 25000 y 0.
**Comprobación:** en *Table Editor → usuarios* están los dos correos, con los roles `jefe_operaciones` y `chofer`.

## 5. Configurar la aplicación

```bash
cp .env.example .env.local
```

Abre `.env.local` y completa:

| Variable | ¿Obligatoria? | Tipo | De dónde sale |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | Pública | Supabase → *Project Settings → Data API*, campo *Project URL* |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Pública | Supabase → *Project Settings → API Keys*, clave *Publishable* |
| `RUTAS_FIRMA_SECRET` | Sí | **Secreta** | La generas tú con el comando de abajo. Mínimo 32 caracteres |
| `ORS_API_KEY` | No | **Secreta** | [account.heigit.org](https://account.heigit.org): crear la cuenta gratuita y copiar la clave |
| Las demás | No | — | Se dejan vacías para esta instalación |

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Las claves secretas se quedan en tu computador. No las compartas ni las subas a un repositorio.

**Comprobación:** `git status` no muestra `.env.local`.

> Las variables `NEXT_PUBLIC_*` quedan fijas al construir la aplicación. Si cambias alguna, repite el paso 6.

## 6. Construir y ejecutar

```bash
npm ci
npm run build
npm start
```

**Resultado esperado:** `npm run build` termina sin errores y `npm start` muestra `http://localhost:3000`. Deja esa ventana abierta; para detener la aplicación, presiona `Ctrl + C`.

## 7. Comprobar que funciona

Abre <http://localhost:3000/api/health>. Debe responder:

```json
{ "estado": "ok", "version": "1.0.0", "baseDatos": "disponible" }
```

Si dice `"degradado"`, la aplicación está funcionando pero no llega a la base: revisa la URL de Supabase.

## 8. Recorrido de prueba

1. Entra a <http://localhost:3000> con `jefe.prueba@sgdf.test`.
2. En **Rutas**, elige el chofer y el origen, presiona **Seleccionar todos**, luego **Calcular ruta óptima** y **Guardar y asignar al chofer**.
3. Cierra la sesión y entra con `chofer.prueba@sgdf.test`. En **Mi ruta**, marca las 3 paradas como **Entregado**. Cobra en efectivo las que tienen saldo.
4. Vuelve a entrar como jefe. En **Rutas**, abre la ruta, completa **Cierre de la ruta** con el efectivo que registró el chofer, los kilómetros y los litros, y confirma.

**Resultado esperado:** la ruta queda como **Ruta cerrada** y dice «La caja cuadra».

El detalle de cada pantalla está en el [manual de usuario](manual-usuario.md). Para repetir el recorrido, ejecuta otra vez `supabase/seed_planificar.sql`.

## Problemas frecuentes

| Qué ves | Causa | Solución |
|---|---|---|
| PowerShell dice que `npm.ps1` no se puede cargar porque la ejecución de scripts está deshabilitada | Configuración de Windows | Usa `npm.cmd` y `npx.cmd` en vez de `npm` y `npx`, o trabaja en el *Símbolo del sistema* |
| `npx` pregunta si puede instalar `supabase` | Es la primera vez que se usa | Responde `y` |
| `supabase link` o `db push` falla con la contraseña | No es la contraseña de la base | Restablécela en *Project Settings → Database* |
| `db push` responde «Local database is up to date» y en *Table Editor* no hay tablas | Se ejecutó sin `--linked` y apuntó a una base local | Ejecuta `npx supabase db push --linked` |
| `db push` no logra conectarse | La red bloquea el puerto de la base | Usa otra red o la alternativa con *SQL Editor* |
| «Database error creating new user» al crear un usuario | El correo no está autorizado | Ejecuta antes `supabase/seed.sql` |
| `seed_planificar.sql` dice que falta el chofer de prueba | Se ejecutó antes de crear los usuarios | Crea los usuarios y ejecuta `seed.sql` otra vez |
| El ingreso responde «Los datos ingresados no son válidos» con el correo correcto | La contraseña tiene menos de 8 caracteres | En *Authentication → Users*, elimina el usuario y créalo de nuevo con una contraseña de 8 caracteres o más |
| El inicio de sesión rechaza al usuario recién creado | Faltó marcar **Auto Confirm User** | Elimina el usuario en *Authentication* y créalo de nuevo con la opción marcada |
| `npm run build` no logra descargar la fuente Manrope | Sin conexión a internet | Conéctate y repite el comando |
| `npm run build` avisa que `middleware` está obsoleto | Aviso de Next.js, no es un error | Se puede ignorar |
| El puerto 3000 está en uso | Hay otra aplicación abierta | `npm start -- -p 3001` y abre `http://localhost:3001` |
| `/api/health` responde `degradado` | URL incorrecta o proyecto pausado | Corrige `.env.local` y repite el paso 6, o reactiva el proyecto en Supabase |
| «Falta configurar RUTAS_FIRMA_SECRET» | La variable está vacía o tiene menos de 32 caracteres | Complétala y reinicia `npm start` |
| La ruta aparece como «simulada» | Falta la clave de OpenRouteService o no respondió | Es un modo válido. Ver la [guía de operación](operacion.md) |
| El botón **Iniciar Sesión con Google** no funciona | Requiere configurar ese proveedor en Supabase | Usa correo y contraseña |

## Desinstalar

Elimina la carpeta del código y, en Supabase, borra el proyecto en *Project Settings → General*.
