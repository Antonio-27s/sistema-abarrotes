# Sistema de ventas e inventario para abarrotes

Sistema web modular para operación comercial, inventario y administración de una empresa de abarrotes en Perú. El repositorio contiene una aplicación Next.js, una API NestJS y una base PostgreSQL con procedimientos almacenados para las escrituras críticas.

> **Alcance vigente:** la facturación electrónica y la integración con SUNAT no forman parte de la etapa actual. Se evaluarán en una etapa futura lejana, después de consolidar la operación interna, inventario, compras, ventas, caja, transferencias y reportes.

## Estado actual

Están implementados:

- Autenticación con access token, refresh token HttpOnly y contraseñas Argon2id.
- Trazabilidad de errores con mensajes de API, `requestId`, logs estructurados y pantallas de recuperación.
- Usuarios, roles, permisos y autorización por sucursal.
- Empresa, sucursales y almacenes.
- Productos, categorías, marcas, unidades y datos tributarios peruanos.
- Presentaciones con factores de conversión: unidades, paquetes, cajas, bolsas, docenas y sacos.
- Listas de precios por sucursal y precio efectivo por presentación.
- Inventario, kardex, ajustes, costos y valorización.
- Lotes, vencimientos, alertas, mermas y recomendaciones FEFO.
- Compras, proveedores, pagos e ingreso de lotes.
- POS, clientes, pagos, caja y turnos.
- Ventas, historial, comprobante interno, PDF, anulaciones y devoluciones.
- Asignación FEFO automática en ventas y restauración al lote original en devoluciones.
- Transferencias documentales entre almacenes y sucursales: borrador, edición, despacho FEFO, recepción parcial/completa, incidencias, cancelación, costos, PDF y mercadería en tránsito.
- Reportes operativos.

La interfaz principal está disponible bajo `/dashboard`. El entorno de GitHub Codespaces está configurado y el acceso autenticado al panel es funcional.

## Stack

- **Frontend:** Next.js 15, React 19, TypeScript.
- **Backend:** NestJS 10, Prisma, Zod.
- **Persistencia:** PostgreSQL 16 y SQL/PLpgSQL.
- **Sesiones y soporte:** Redis 7.
- **Monorepo:** pnpm 9.15.4 y Turborepo.
- **Entorno:** Docker Compose y GitHub Codespaces.

## Estructura

- `apps/web`: aplicación Next.js, POS y panel administrativo.
- `apps/api`: API REST NestJS organizada por módulos y capas.
- `packages/contracts`: esquemas Zod y tipos compartidos.
- `packages/ui`: elementos visuales compartidos.
- `database/migrations`: migraciones SQL versionadas `0001`–`0015`.
- `database/tests`: pruebas smoke y contratos PostgreSQL.
- `database/init`: inicialización automática del contenedor PostgreSQL.
- `infrastructure/scripts`: reset, migraciones y pruebas SQL.
- `.devcontainer`: configuración reproducible para Codespaces.
- `docs`: arquitectura, estado y decisiones técnicas.

## Desarrollo en Codespaces

El contenedor de desarrollo instala Node.js 20, pnpm, Docker Compose, dependencias y Prisma Client. PostgreSQL y Redis se levantan al iniciar el Codespace.

```bash
pnpm db:test
pnpm dev
```

Abre el puerto privado `3000 · Aplicación web`. Next.js utiliza `/api/v1` y reenvía las solicitudes a NestJS dentro del Codespace.

Documentación detallada: [`docs/codespaces.md`](docs/codespaces.md).

La matriz de acceso por sucursal está en [`docs/rbac.md`](docs/rbac.md) y la revisión de campos de formularios en [`docs/auditoria-campos-formularios.md`](docs/auditoria-campos-formularios.md).

## Desarrollo local

```bash
cp .env.example .env
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install --frozen-lockfile
pnpm --filter @abarrotes/api prisma:generate
docker compose up -d postgres redis
pnpm dev
```

Aplicación: `http://localhost:3000`  
API: `http://localhost:3001/api/v1`

También se puede construir todo con:

```bash
docker compose up --build
```

## Configuración inicial

Con PostgreSQL activo, ejecuta una sola vez:

```bash
pnpm --filter @abarrotes/api setup:initial \
  <RUC_VALIDO> "Mi Empresa" admin admin@empresa.pe 'UnaClaveSegura123!'
```

El comando crea empresa, sucursal principal y administrador. El RUC debe tener 11 dígitos, un prefijo aceptado (`10`, `15`, `17` o `20`) y dígito verificador válido.

## Datos de demostración

Con la API en ejecución (`pnpm dev`) y después de `setup:initial`, se puede poblar un escenario funcional para revisar frontend y backend:

```bash
pnpm seed:demo 'UnaClaveSegura123!'
# Usuario distinto de admin o API remota:
pnpm --filter @abarrotes/api seed:demo 'UnaClaveSegura123!' miusuario http://127.0.0.1:3001/api/v1
```

El seeder crea o reutiliza categorías, marcas, ocho productos, presentaciones, lista de precios predeterminada, dos almacenes, un proveedor, una compra con lotes, una caja con turno abierto, dos clientes y una venta de ejemplo. También configura las series `F001`, `B001` y `NV01`, necesarias para emitir comprobantes.

La compra y la venta usan claves de idempotencia fijas, por lo que volver a ejecutar el comando no duplica esos documentos. Los productos, clientes y demás catálogos se buscan por sus códigos antes de crearse. El comando está pensado solo para desarrollo y queda bloqueado con `NODE_ENV=production` salvo que se defina `SEED_DEMO_ALLOW=1`.

## Despliegue

El frontend Next.js se puede desplegar en Vercel seleccionando `apps/web` como **Root Directory**. La API NestJS se despliega como contenedor en un servicio como Render, Railway, Fly.io o un VPS, y PostgreSQL debe ser una base administrada o un servidor accesible.

La configuración de Vercel está en `apps/web/vercel.json`. Las variables necesarias son `API_URL` (URL pública de la API, sin `/api/v1`) y `NEXT_PUBLIC_API_URL=/api/v1`. El recorrido consolidado de Codespaces, PC local, GitHub, Render y Vercel está en [`docs/deployment-vercel.md`](docs/deployment-vercel.md).

## Validación

```bash
pnpm db:test
pnpm --filter @abarrotes/contracts build
pnpm --filter @abarrotes/api build
pnpm --filter @abarrotes/api test -- --runInBand
pnpm --filter @abarrotes/web build
```

Validación registrada del estado actual:

- PostgreSQL 16: disponible y comprobado.
- Migraciones `0001`–`0013`: ejecutadas desde una base limpia. La `0014` corrige el bloqueo de existencias en ventas y la `0015` consolida los roles Administrador, Almacenero y Vendedor. Ambas quedan cubiertas por la validación de `db:test` al ejecutarse en un entorno con Docker.
- Pruebas SQL smoke y contratos: aprobadas.
- Contracts y API: compilan.
- API: 23 suites y 59 pruebas aprobadas.
- Next.js: build de producción aprobado.

Las pruebas funcionales de concurrencia y los escenarios integrales con volumen de datos siguen siendo trabajo pendiente; consulta [`docs/estado-actual.md`](docs/estado-actual.md).

## Principios técnicos

- Monolito modular con capas de aplicación, infraestructura y presentación.
- Prisma para consultas y PostgreSQL para comandos transaccionales críticos.
- `bigint identity` interno, UUID público y códigos oficiales estables.
- Sucursal activa obligatoria para operaciones protegidas.
- Idempotencia en comandos críticos mediante UUID de solicitud.
- La base de datos es la autoridad de stock, lotes, costos, IGV, correlativos y caja.
- Ningún módulo de facturación electrónica/SUNAT debe añadirse en el alcance cercano.
