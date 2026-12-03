# Desarrollo con GitHub Codespaces

## Entorno configurado

`.devcontainer/devcontainer.json` define un entorno reproducible con:

- Node.js 20.
- pnpm 9.15.4 mediante Corepack.
- Docker-in-Docker y Docker Compose.
- PostgreSQL 16 y Redis 7.
- Instalación de dependencias del monorepo.
- Generación de Prisma Client.
- Build inicial de contratos.
- Extensiones para TypeScript, Prisma, Docker, PostgreSQL y formato.
- Puertos privados 3000, 3001, 5432 y 6379.

`post-start.sh` levanta PostgreSQL y Redis. El script de inicialización de PostgreSQL usa el socket Unix `/run/postgresql`, necesario durante `docker-entrypoint-initdb.d`.

`NODE_ENV` no se fija globalmente en el Dev Container. Next.js y NestJS determinan el valor correcto según el comando; esto permite ejecutar tanto `dev` como builds de producción.

## Inicio habitual

```bash
docker compose ps
pnpm dev
```

Abre `3000 · Aplicación web` desde **Ports**. Next.js recibe `/api/v1` y utiliza `API_URL=http://127.0.0.1:3001` para comunicarse con NestJS.

## Configuración inicial

Con PostgreSQL activo:

```bash
pnpm --filter @abarrotes/api setup:initial \
  <RUC_VALIDO> "Mi Empresa" admin admin@empresa.pe 'UnaClaveSegura123!'
```

El script acepta también un separador `--`, pero se recomienda la forma anterior. Crea empresa, sucursal principal y administrador. Solo debe ejecutarse una vez sobre una base nueva.

## Validación completa

```bash
pnpm db:test
pnpm --filter @abarrotes/contracts build
pnpm --filter @abarrotes/api build
pnpm --filter @abarrotes/api test -- --runInBand
pnpm --filter @abarrotes/web build
```

`pnpm db:test` crea PostgreSQL 16 temporal, aplica las migraciones `0001`–`0015`, ejecuta las pruebas SQL una sola vez y elimina el entorno temporal.

## Operación de servicios

```bash
docker compose up -d postgres redis
docker compose ps
docker compose logs -f postgres
```

Para ejecutar servicios por separado:

```bash
pnpm --filter @abarrotes/api dev
pnpm --filter @abarrotes/web dev
```

Comprobaciones HTTP:

```bash
curl -i http://localhost:3001/api/v1/health
curl -i http://localhost:3000/api/v1/health
```

Ambas deben responder `200` cuando API y proxy están disponibles.

## Reiniciar datos

```bash
pnpm db:reset
```

Este comando elimina el volumen local y vuelve a crear PostgreSQL con todas las migraciones. Después se debe ejecutar nuevamente `setup:initial`.

## Autenticación

El login guarda el access token en `sessionStorage` y recibe el refresh token como cookie HttpOnly. `GET /api/v1/auth/me` carga usuario, roles y sucursales. Los IDs `bigint` del usuario se normalizan antes de incluirse y consumirse en el JWT.

Para limpiar una sesión del navegador:

```js
sessionStorage.clear();
localStorage.clear();
```

## Secretos

Las credenciales de `.devcontainer` son exclusivamente locales y temporales. Credenciales externas deben configurarse en **Settings → Secrets and variables → Codespaces**. No se deben versionar `.env`, contraseñas, tokens, RUC personales ni cadenas de conexión reales.

## Alcance

Codespaces soporta el desarrollo de los módulos internos actuales. La facturación electrónica y SUNAT están diferidas a una etapa futura lejana y no forman parte de la configuración ni del entorno actual.
