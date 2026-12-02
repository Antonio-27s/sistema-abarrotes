# Arquitectura del sistema

## Estilo

El backend es un monolito modular NestJS. Los módulos se despliegan juntos y mantienen límites internos para reducir acoplamiento. La organización toma principios de Clean Architecture y un CQRS ligero: las consultas usan repositorios Prisma/SQL y las escrituras críticas se delegan a PostgreSQL.

## Monorepo

- `apps/api`: API REST NestJS.
- `apps/web`: aplicación Next.js.
- `packages/contracts`: validación y tipos compartidos.
- `packages/ui`: elementos visuales reutilizables.
- `database`: esquema, migraciones, funciones, vistas y pruebas.
- `infrastructure`: Docker y automatización operativa.

pnpm administra los workspaces y Turborepo coordina tareas.

## Capas de los módulos API

- `dto`: esquemas de entrada y contratos.
- `presentation`: controladores, guards y transporte HTTP.
- `application`: coordinación de casos de uso.
- `infrastructure`: repositorios, Prisma y llamadas SQL.

Los controladores no contienen SQL. Los repositorios no toman decisiones de autorización. Los servicios no dependen del transporte HTTP.

## Persistencia

- PostgreSQL 16 es la autoridad final de datos.
- Las migraciones SQL se encuentran en `database/migrations` y se ejecutan en orden.
- Los procedimientos almacenados protegen stock, lotes, costos, caja, compras, ventas y transferencias.
- Prisma se usa para conexión y consultas; no sustituye las reglas transaccionales de PostgreSQL.
- Los comandos críticos reciben un `requestId` UUID cuando requieren idempotencia.
- Las cantidades de presentaciones se convierten a unidad base antes de afectar existencias.

## Identificadores

- PK interna: `bigint GENERATED ALWAYS AS IDENTITY`.
- Identificador público: UUID.
- Código de negocio: string único.
- Catálogos oficiales: código string estable.

## Seguridad

- Contraseñas con Argon2id.
- Access token firmado y de corta duración.
- Refresh token opaco en cookie HttpOnly y hash SHA-256 en PostgreSQL.
- Guard de autenticación y guard de permisos.
- Autorización por permiso y sucursal activa.
- IDs de usuario normalizados a número seguro antes de consultas `bigint`.
- Operaciones administrativas y críticas auditables.

## Inventario y FEFO

El movimiento de inventario es la unidad transaccional del kardex. Los productos controlados por lote requieren un lote explícito o una asignación automática FEFO. Las ventas registran la relación detalle-lote y las devoluciones restauran exactamente los lotes originales.

Las transferencias retiran stock del origen al despachar y lo incorporan al destino únicamente cuando la recepción es conforme. Las cantidades faltantes o dañadas se procesan como discrepancias sin incrementar stock destino.

## Frontend y acceso a la API

Next.js consume rutas relativas `/api/v1`. Una regla de `rewrites` dirige las solicitudes hacia NestJS mediante `API_URL`. Esto permite funcionar en localhost, Docker y Codespaces sin que el navegador dependa de `localhost` para alcanzar la API.

La sucursal activa se conserva en el navegador y se envía como `x-branch-id` en operaciones protegidas.

## Entornos

- Desarrollo local con aplicaciones nativas y PostgreSQL/Redis en Docker.
- Stack completo mediante `docker-compose.yml`.
- Pruebas SQL aisladas mediante `docker-compose.test.yml`.
- Desarrollo remoto reproducible mediante `.devcontainer` y GitHub Codespaces.

## Límite funcional

La arquitectura actual no incluye facturación electrónica. La integración SUNAT se mantiene fuera del alcance hasta una etapa futura lejana; no debe introducirse como dependencia de ventas, POS ni comprobantes internos actuales.
