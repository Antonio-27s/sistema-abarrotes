# Revisión de calidad y organización

## Estructura obligatoria

Cada módulo funcional utiliza:

- `dto`: contratos, esquemas Zod y pruebas de validación.
- `presentation`: controladores HTTP, guards y serialización.
- `application`: casos de uso, coordinación e idempotencia.
- `infrastructure`: Prisma, SQL y procedimientos almacenados.

Los controladores no contienen SQL. Los servicios no conocen HTTP. Los repositorios no deciden permisos ni validan DTO. El código productivo no utiliza `any`.

## Módulos adaptados

- Autenticación y sesiones.
- Configuración de empresa y sucursales.
- Administración de usuarios, roles y permisos.
- Ventas.
- Productos.
- Inventario.
- Compras.
- Proveedores.

## Infraestructura transversal

- `PrismaService` y `DatabaseModule`.
- Validación compartida con `parseInput`.
- Guards y decoradores de seguridad.
- Contratos compartidos frontend/backend.
- Filtro global de excepciones.

## Pruebas ejecutables

Se incluyen pruebas para autenticación, administración, configuración, ventas, productos, inventario, compras y proveedores. Las pruebas SQL de integración requieren PostgreSQL 16 real; no deben sustituirse por SQLite ni resultados declarados manualmente.

## Regla para implementaciones futuras

Una funcionalidad no se considera terminada hasta que:

1. Respete las capas anteriores.
2. Compile en modo estricto.
3. Incluya pruebas de validación o servicio.
4. Ejecute las pruebas existentes sin regresiones.
5. Mantenga transacciones e integridad crítica en PostgreSQL.
