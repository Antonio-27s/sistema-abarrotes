# Sistema de ventas e inventario

Monorepo para un sistema de abarrotes basado en Next.js, NestJS, PostgreSQL, Prisma y procedimientos almacenados.

## Arquitectura

- `apps/web`: interfaz administrativa y POS con Next.js.
- `apps/api`: API modular NestJS.
- `packages/contracts`: contratos Zod y tipos compartidos.
- `packages/ui`: componentes visuales compartidos.
- `database`: migraciones, procedimientos, vistas, semillas y pruebas SQL.
- `infrastructure`: Docker y scripts operativos.
- `docs`: decisiones y documentación técnica.

## Inicio rápido

1. Copiar `.env.example` a `.env` y cambiar secretos.
2. Instalar pnpm: `corepack enable`.
3. Instalar dependencias: `pnpm install`.
4. Levantar PostgreSQL: `pnpm db:up`.
5. Desarrollo local: `pnpm dev`.

Alternativamente, ejecutar todo con `docker compose up --build`.

## PostgreSQL y pruebas SQL con Docker

```bash
pnpm db:check     # comprueba Docker y Compose
pnpm db:reset     # recrea PostgreSQL y aplica todas las migraciones
pnpm db:test      # PostgreSQL 16 temporal, migraciones y pruebas database/tests
pnpm db:logs      # logs del motor local
```

`docker-compose.test.yml` utiliza una base temporal en memoria y se elimina al terminar. El flujo CI `.github/workflows/sql-integration.yml` ejecuta las mismas pruebas SQL en cada cambio de base de datos.

## Configuración inicial

Después de aplicar `0001` y `0002`, ejecutar una sola vez:

```bash
corepack pnpm --filter @abarrotes/api setup:initial -- \
  <RUC_VALIDO> "Mi Empresa SAC" admin admin@empresa.pe 'UnaClaveSegura123!'
```

El RUC debe ser real y superar la validación del dígito verificador. El comando crea de forma controlada la empresa, sucursal principal y administrador. Después, la administración continúa por la API protegida.

Endpoints de configuración:

- `GET/POST /api/v1/configuration/companies`
- `GET /api/v1/configuration/companies/:companyId/branches`
- `POST /api/v1/configuration/branches`

Endpoints administrativos:

- `GET/POST /api/v1/administration/users`
- `PATCH /api/v1/administration/users/:id/status`
- `POST /api/v1/administration/users/:id/roles`
- `GET/POST /api/v1/administration/roles`
- `GET /api/v1/administration/permissions`

Estas rutas requieren `Authorization: Bearer ...` y la sucursal activa mediante `x-branch-id` o `branchId`.

Interfaz administrativa disponible:

- `/dashboard`: resumen administrativo.
- `/dashboard/ventas`: historial, filtros, detalle de productos y pagos, y anulación.
- `/dashboard/productos`: catálogo, precios, IGV y controles de stock.
- `/dashboard/inventario`: almacenes, existencias, valorización y ajustes.
- `/dashboard/caja`: cajas, apertura, movimientos, arqueo y cierre de turnos.
- `/dashboard/proveedores`: datos fiscales, contactos y condiciones de crédito.
- `/dashboard/compras`: comprobantes de compra, lotes, vencimientos e ingreso de stock.
- `/dashboard/configuracion`: empresa y sucursales.
- `/dashboard/usuarios`: usuarios, estado y alta segura.
- `/dashboard/roles`: roles y permisos agrupados por módulo.

La interfaz incluye selector global de sucursal, renovación automática de sesión, navegación protegida, formularios validados, tablas responsive y diálogos de edición.

## Autenticación

Endpoints disponibles:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

El access token es breve y el refresh token opaco se guarda como cookie HttpOnly; en PostgreSQL solo se conserva su hash SHA-256. Las contraseñas usan Argon2id. Después de crear empresa y sucursal, crear el primer administrador con:

```bash
corepack pnpm --filter @abarrotes/api admin:create -- admin admin@empresa.pe 'UnaClaveSegura123!' 1
```

Las operaciones protegidas utilizan `AccessTokenGuard`, `PermissionsGuard`, `@RequirePermissions()` y `@CurrentUser()`. El endpoint de ventas ya obtiene el usuario autenticado y exige `VENTAS.CREAR` para la sucursal enviada.

## Principios

- Monolito modular y Clean Architecture.
- CQRS ligero: Prisma para consultas y procedimientos PostgreSQL para comandos críticos.
- UUID público; `bigint identity` interno; código string de negocio.
- Idempotencia obligatoria para comandos transaccionales.
- La base de datos es la autoridad final para stock, IGV, correlativos y caja.
