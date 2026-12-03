# Despliegue: Vercel + API en contenedores

## Arquitectura recomendada

```
Navegador
   │
   ▼
Vercel (Next.js, apps/web)
   │  /api/*  (rewrite de Next.js)
   ▼
API NestJS (contenedor en Render/Railway/Fly/VPS)
   │
   ▼
PostgreSQL administrado
```

Vercel aloja el frontend. La API de este repositorio es un servidor NestJS persistente que usa Prisma, SQL con procedimientos almacenados y Argon2 nativo; por eso se despliega como contenedor y no como una función serverless de Vercel.

La aplicación web nunca necesita conocer el dominio de la API en el navegador: `next.config.ts` reescribe `/api/*` hacia `API_URL`. Esto mantiene las cookies de refresh como first-party y evita depender de CORS en el navegador.

## 1. Base de datos

1. Crea PostgreSQL 16 en un proveedor administrado.
2. Obtén la cadena de conexión y añade `sslmode=require` si el proveedor lo exige.
3. Aplica las migraciones **sobre una base vacía**, desde la raíz del repositorio y con `psql` instalado:

```bash
export DATABASE_URL='postgresql://usuario:clave@host:5432/abarrotes?schema=public&sslmode=require'
sh infrastructure/scripts/migrate.sh
```

El script ejecuta `0001`–`0014` en orden. No lo vuelvas a ejecutar completo sobre una base ya migrada: para cambios posteriores aplica únicamente las migraciones nuevas.

## 2. API NestJS

Construye la imagen con el Dockerfile existente:

```bash
docker build -f infrastructure/docker/api.Dockerfile -t abarrotes-api .
```

Despliégala en un servicio de contenedores y define:

| Variable             | Valor                                                                   |
| -------------------- | ----------------------------------------------------------------------- |
| `NODE_ENV`           | `production`                                                            |
| `API_PORT`           | `3001` (o el puerto que asigne la plataforma)                           |
| `DATABASE_URL`       | Cadena de PostgreSQL                                                    |
| `JWT_ACCESS_SECRET`  | Secreto aleatorio de al menos 32 caracteres                             |
| `JWT_REFRESH_SECRET` | Otro secreto distinto de al menos 32 caracteres                         |
| `CORS_ORIGIN`        | `https://tu-app.vercel.app` (separado por comas si hay varios dominios) |
| `ACCESS_TOKEN_TTL`   | `15m`                                                                   |
| `REFRESH_TOKEN_TTL`  | `7d`                                                                    |

La API debe quedar accesible por HTTPS, por ejemplo `https://api.midominio.com`. Comprueba:

```bash
curl https://api.midominio.com/api/v1/health
```

Después crea la empresa, sucursal y administrador ejecutando `setup:initial` dentro del contenedor o entorno de la API:

```bash
pnpm --filter @abarrotes/api setup:initial \
  20123456786 "Mi Empresa" admin admin@empresa.pe 'UnaClaveSegura123!'
```

`seed:demo` es solo para entornos de demostración; no lo ejecutes en producción.

## 3. Proyecto en Vercel

1. Importa el repositorio en Vercel.
2. En **Root Directory**, selecciona `apps/web`.
3. Mantén el framework **Next.js**.
4. `apps/web/vercel.json` ya define:
   - instalación con pnpm desde la raíz del monorepo;
   - build de `@abarrotes/contracts` y `@abarrotes/ui` antes de Next.js.
5. Define estas variables de entorno para Production (y Preview si corresponde):

| Variable              | Valor                                                         |
| --------------------- | ------------------------------------------------------------- |
| `API_URL`             | `https://api.midominio.com` — sin `/api/v1` y sin barra final |
| `NEXT_PUBLIC_API_URL` | `/api/v1`                                                     |

`API_URL` se usa durante el build para generar los rewrites. Si la cambias, vuelve a desplegar. `NEXT_PUBLIC_API_URL=/api/v1` hace que login y el cliente HTTP usen el mismo origen de Vercel.

6. Despliega. Vercel asignará un dominio `https://tu-app.vercel.app`.

También puedes desplegar desde CLI:

```bash
cd apps/web
vercel --prod
```

## 4. Verificación

- `https://tu-app.vercel.app/login` carga correctamente.
- El login responde a través de `https://tu-app.vercel.app/api/v1/auth/login`.
- El health check de la API responde `{"status":"ok","database":"up"}`.
- El refresh token se guarda como cookie `HttpOnly`, `Secure` y `SameSite=Lax`.
- El panel, POS, compras, inventario y reportes consultan la misma API.

## Solución de problemas

- **Build de Vercel falla pidiendo `API_URL`**: define la variable antes de desplegar; `next.config.ts` la exige cuando `VERCEL=1`.
- **`/api/...` devuelve 404 o 502**: revisa que `API_URL` no incluya `/api/v1`, que la API esté activa y que el rewrite se haya generado en un build nuevo.
- **Error CORS**: añade el dominio exacto de Vercel a `CORS_ORIGIN` en la API y reiníciala.
- **Login correcto pero la sesión no se renueva**: verifica que `NEXT_PUBLIC_API_URL` sea `/api/v1`; no uses el dominio externo de la API en el navegador, porque las cookies `SameSite=Lax` dejarían de ser first-party.
- **Error de Prisma o tablas inexistentes**: revisa `DATABASE_URL`, SSL y que las migraciones se hayan aplicado.
