# Despliegue y operación: Codespaces, PC local, Render y Vercel

Esta guía consolida el recorrido realizado, sin repetir los intentos fallidos. Los valores entre `<...>` deben sustituirse; las contraseñas y cadenas de conexión reales no se versionan.

## 1. Dónde se hace cada cambio

| Ubicación               | Qué se hace allí                                                                                           | Qué no se hace allí                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **GitHub**              | Ramas, commits, pull requests e integración en `main`.                                                     | No se ejecutan migraciones ni se configuran secretos de Render/Vercel. |
| **GitHub Codespaces**   | Desarrollo, base PostgreSQL temporal, pruebas, build y validación del seeder.                              | No es el hosting permanente de producción.                             |
| **PC local — Git Bash** | Clonar/actualizar el repositorio, generar Prisma Client y ejecutar comandos administrativos contra Render. | No hace falta levantar `pnpm dev` cuando el seeder usa la API remota.  |
| **Render**              | PostgreSQL administrado, API NestJS con Docker, variables de entorno y health check.                       | No se edita código fuente manualmente.                                 |
| **Vercel**              | Frontend Next.js, variables de build/entorno y dominio público.                                            | No se aloja allí la API NestJS ni PostgreSQL.                          |
| **Navegador**           | Verificación de health checks, login y operación funcional.                                                | No se modifican datos de configuración del despliegue.                 |

La arquitectura resultante es:

```text
Navegador → Vercel / Next.js → /api/* → API NestJS en Render → PostgreSQL en Render
```

`next.config.ts` reescribe `/api/*` hacia `API_URL`. Por eso el navegador usa el mismo origen de Vercel y la cookie de refresh permanece como first-party.

## 2. Codespaces: desarrollo y validación

**Ubicación:** terminal del Codespace y editor web/VS Code conectado al Codespace.

El Dev Container instala Node.js, pnpm, dependencias, Prisma Client, PostgreSQL y Redis. Los cambios de código se realizan aquí o en otro clon de Git, pero siempre se integran mediante GitHub.

### 2.1 Comprobar servicios y validar

```bash
docker compose ps
pnpm db:test
pnpm --filter @abarrotes/contracts build
pnpm --filter @abarrotes/api build
pnpm --filter @abarrotes/api test -- --runInBand
pnpm --filter @abarrotes/web build
```

Validación obtenida durante el recorrido:

- Contracts y API compilan.
- API: 21 suites y 48 pruebas aprobadas.
- Next.js: build de producción aprobado.
- Health de la API del Codespace: HTTP 200 con base de datos `up`.

### 2.2 Ejecutar la aplicación del Codespace

```bash
pnpm dev
```

Abrir el puerto privado `3000 · Aplicación web`. La API queda en el puerto `3001`.

Para una base nueva del Codespace, la inicialización y los datos demo se ejecutan **dentro del Codespace**:

```bash
pnpm --filter @abarrotes/api setup:initial <RUC_VALIDO> "Mi Empresa" admin admin@empresa.pe '<CLAVE_ADMIN>'
pnpm seed:demo '<CLAVE_ADMIN>'
```

En este caso `seed:demo` usa por defecto `http://127.0.0.1:3001/api/v1`; por eso `pnpm dev` debe estar activo.

### 2.3 Cambios versionados

Los cambios se hicieron en archivos del repositorio y se integraron en GitHub:

- **PR #1:** modernización de la interfaz y formato con Prettier.
- **PR #2:** seeder API-driven `seed:demo`.
- **PR #3:** migración `0014_fix_venta_bloqueo_existencias.sql` y preparación de Vercel/Render.

Los tres PR figuran como mergeados. Después de integrarlos, cualquier clon local debe actualizarse con `git pull`.

## 3. GitHub: fuente de los despliegues

**Ubicación:** repositorio `Antonio-27s/sistema-abarrotes`, rama `main`.

Antes de desplegar o actualizar un entorno, comprobar que `main` contiene estos cambios:

| Archivo                                                      | Cambio integrado                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `apps/web/vercel.json`                                       | Instalación y build del monorepo desde Vercel.                            |
| `apps/web/next.config.ts`                                    | Rewrite `/api/*`, validación de `API_URL` y salida compatible con Vercel. |
| `apps/web/src/modules/auth/login-form.tsx`                   | Fallback del cliente de autenticación a `/api/v1`.                        |
| `infrastructure/docker/api.Dockerfile`                       | Prisma Client se genera después de copiar el schema.                      |
| `apps/api/src/scripts/setup-initial.ts`                      | Creación de empresa, sucursal y administrador.                            |
| `apps/api/src/scripts/seed-demo.ts`                          | Datos demo mediante API y series mediante Prisma.                         |
| `database/migrations/0014_fix_venta_bloqueo_existencias.sql` | Corrección del bloqueo de existencias al registrar ventas.                |

Render y Vercel despliegan desde GitHub; no se corrigen archivos directamente en sus paneles.

## 4. Render: PostgreSQL y API

**Ubicación:** panel de Render.

### 4.1 PostgreSQL

1. Crear una instancia PostgreSQL 16.
2. Conservar dos cadenas distintas:
   - **Internal Database URL:** para `DATABASE_URL` del Web Service de Render.
   - **External Database URL:** para migraciones y scripts ejecutados desde la PC local.
3. No usar la URL `https://` de la API como `DATABASE_URL`.

### 4.2 Web Service de la API

Configuración utilizada:

| Campo          | Valor                                  |
| -------------- | -------------------------------------- |
| Runtime        | Docker                                 |
| Root Directory | Vacío                                  |
| Dockerfile     | `infrastructure/docker/api.Dockerfile` |
| Build context  | `.`                                    |
| Health check   | `/api/v1/health`                       |

Variables del servicio:

| Variable             | Valor                                           |
| -------------------- | ----------------------------------------------- |
| `NODE_ENV`           | `production`                                    |
| `API_PORT`           | `10000`                                         |
| `DATABASE_URL`       | Internal Database URL de Render                 |
| `JWT_ACCESS_SECRET`  | Secreto aleatorio de al menos 32 caracteres     |
| `JWT_REFRESH_SECRET` | Otro secreto distinto de al menos 32 caracteres |
| `CORS_ORIGIN`        | Origen exacto de Vercel, sin ruta final         |
| `ACCESS_TOKEN_TTL`   | `15m`                                           |
| `REFRESH_TOKEN_TTL`  | `7d`                                            |

Después del despliegue, la API debe aparecer **Live**. La URL usada en el recorrido fue:

```text
https://abarrotes-api-c90y.onrender.com
```

Cuando Vercel entregue el dominio definitivo, actualizar `CORS_ORIGIN` con ese origen exacto y volver a desplegar/reiniciar la API. CORS no sustituye la autenticación.

## 5. PC local con Windows: repositorio y base de Render

**Ubicación:** Git Bash, en:

```text
C:\Users\Admind\Desktop\sistema-abarrotes\sistema-abarrotes
```

### 5.1 Preparar el clon —solo la primera vez—

```bash
# Desde la carpeta donde guardas tus repositorios, si todavía no existe el clon:
git clone https://github.com/Antonio-27s/sistema-abarrotes.git

# En el equipo del recorrido, la raíz del repositorio quedó en:
cd ~/Desktop/sistema-abarrotes/sistema-abarrotes
pnpm install --frozen-lockfile
pnpm --filter @abarrotes/api exec prisma generate
```

La generación de Prisma Client resolvió los errores TypeScript `TS2347` y `TS2339` de `setup:initial`.

En actualizaciones posteriores basta con:

```bash
cd ~/Desktop/sistema-abarrotes/sistema-abarrotes
git switch main
git pull origin main
pnpm install --frozen-lockfile
pnpm --filter @abarrotes/api exec prisma generate
```

### 5.2 Configurar la conexión externa

En la misma terminal Git Bash:

```bash
export DATABASE_URL='<External Database URL de Render>'
case "$DATABASE_URL" in
  postgresql://*|postgres://*) echo "DATABASE_URL correcta" ;;
  *) echo "DATABASE_URL incorrecta" ;;
esac
```

Esta variable pertenece a la terminal actual. Si se cierra Git Bash, hay que exportarla nuevamente. No se debe sustituir por la URL pública de la API.

### 5.3 Aplicar migraciones

Sobre una base vacía, con Docker Desktop activo y desde la raíz del repositorio:

```bash
MSYS_NO_PATHCONV=1 docker run --rm -e DATABASE_URL -v "$(pwd -W)/database:/database:ro" postgres:16-alpine sh -c 'for f in /database/migrations/*.sql; do echo "Aplicando $f"; psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || exit 1; done'
```

Si `0001`–`0013` ya estaban aplicadas y solo falta la corrección de ventas, **no repetir el recorrido completo**; aplicar únicamente:

```bash
MSYS_NO_PATHCONV=1 docker run --rm -e DATABASE_URL -v "$(pwd -W)/database:/database:ro" postgres:16-alpine psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /database/migrations/0014_fix_venta_bloqueo_existencias.sql
```

El error `relation "configuracion.empresa" does not exist` indica que se intentó crear el administrador antes de migrar.

### 5.4 Crear empresa, sucursal y administrador

Con `DATABASE_URL` todavía configurada:

```bash
pnpm --filter @abarrotes/api setup:initial 20123456786 "Mi Empresa" admin admin@empresa.pe '<CLAVE_ADMIN>'
```

El comando debe escribirse en una sola línea. La contraseña necesita al menos 12 caracteres. La salida correcta contiene `empresaId`, `sucursalId` y `usuario`.

### 5.5 Cargar datos demo —opcional—

Solo para una base de demostración y después de `setup:initial`:

```bash
pnpm --filter @abarrotes/api seed:demo '<CLAVE_ADMIN>' admin https://abarrotes-api-c90y.onrender.com/api/v1
```

Aquí intervienen dos valores independientes:

- `DATABASE_URL`: External Database URL de PostgreSQL.
- Último argumento: URL HTTPS de la API terminada en `/api/v1`.

No hace falta ejecutar `pnpm dev` en la PC para este caso. El seeder inicia sesión en la API, crea/reutiliza catálogos, registra una compra, abre o reutiliza el turno del usuario y registra una venta. La compra y la venta usan claves de idempotencia fijas.

Si el entorno local tiene `NODE_ENV=production`, el script exige `SEED_DEMO_ALLOW=1`; no debe ejecutarse sobre una base con datos reales.

## 6. Vercel: frontend

**Ubicación:** panel de Vercel y, para cambios de configuración de build, archivos del repositorio.

1. Importar el mismo repositorio de GitHub.
2. Seleccionar **Root Directory: `apps/web`**.
3. Mantener framework Next.js y no sustituir los comandos definidos en `apps/web/vercel.json`.
4. Definir las variables para Production y, si se usarán, Preview/Development:

| Variable              | Valor                                     |
| --------------------- | ----------------------------------------- |
| `API_URL`             | `https://abarrotes-api-c90y.onrender.com` |
| `NEXT_PUBLIC_API_URL` | `/api/v1`                                 |

`API_URL` lleva únicamente el origen: sin `/api/v1`, sin comillas y sin barra final.

5. Guardar y ejecutar **Redeploy**. Cambiar una variable no actualiza un deployment anterior.
6. Cuando el dominio final esté disponible, configurar ese origen en `CORS_ORIGIN` de Render.

El build y despliegue de Vercel quedó completado después de corregir estas variables.

## 7. Verificación final

**Ubicación:** navegador o terminal local; no modifica configuración.

```bash
curl https://abarrotes-api-c90y.onrender.com/api/v1/health
curl https://<dominio-vercel>/api/v1/health
```

Ambos deben responder HTTP 200 con estado `ok` y base de datos `up`. Después:

1. Abrir `https://<dominio-vercel>/login`.
2. Iniciar sesión con el administrador creado por `setup:initial`.
3. Revisar panel, productos, inventario, compras, caja y POS.
4. Si se cargaron datos demo, comprobar la compra, el turno y la venta generados.

## 8. Trazabilidad de errores

El manejo de errores usa el mismo `requestId` en frontend, API y logs:

- **Frontend:** muestra el mensaje devuelto por la API. En errores de servidor o conexión también muestra la referencia cuando está disponible.
- **Consola del navegador:** los fallos HTTP y de red se registran con prefijo `[api-client]`, incluyendo método, ruta, estado, código, `requestId` y detalles de validación. Los errores de componentes usan el nombre del componente como contexto.
- **Logs de la API:** cada fallo registra `MÉTODO ruta -> estado código requestId mensaje`. Los errores 5xx incluyen stack trace en el servidor.
- **Respuestas no JSON:** el cliente informa el estado HTTP, la ruta y un fragmento de la respuesta en lugar de lanzar `Unexpected token ... is not valid JSON`.
- **Errores de renderizado:** `error.tsx` y `global-error.tsx` muestran una pantalla de recuperación y registran el error en consola.

Para investigar un error 500 en producción, copiar el `requestId` mostrado por el frontend y buscarlo en los logs de Render. La respuesta pública no expone el stack ni credenciales; en desarrollo, el mensaje interno sí incluye más detalle.

## 9. Diagnóstico sin repetir pasos

| Síntoma                                           | Lugar de corrección            | Causa habitual                                                           |
| ------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| `API_URL es obligatorio en Vercel`                | Vercel → Environment Variables | Variable ausente, vacía o no aplicada al entorno desplegado.             |
| `Unexpected token 'N', "Not Found"...`            | Vercel y health checks         | El login recibió un 404 de texto; revisar `API_URL` y el proxy `/api/*`. |
| `relation "configuracion.empresa" does not exist` | PC local → migraciones         | La base todavía no tiene el esquema.                                     |
| Prisma exige `postgresql://` o `postgres://`      | PC local → `DATABASE_URL`      | Se usó una URL HTTPS, un valor vacío o una cadena incorrecta.            |
| `No se pudo conectar con la API`                  | Argumento del seeder y Render  | URL mal escrita, servicio no Live o dominio duplicado.                   |
| `FOR UPDATE is not allowed with DISTINCT`         | Base de datos                  | Falta aplicar la migración `0014`.                                       |
| `TS2347` o `TS2339` en scripts Prisma             | PC local                       | Ejecutar `pnpm --filter @abarrotes/api exec prisma generate`.            |

## 10. Estado pendiente de confirmación

- Ejecutar el seeder con la URL correcta, sin `.com.com` ni `https://https://`, y confirmar el mensaje `Seed demo completado`.
- Verificar el login completo desde el dominio definitivo de Vercel.
- Confirmar que `CORS_ORIGIN` de Render coincide exactamente con ese dominio.
- Rotar la contraseña de PostgreSQL que fue expuesta durante las pruebas y actualizar `DATABASE_URL` en Render y en la terminal local.
