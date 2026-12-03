# Revisión de calidad y criterios de finalización

## Organización obligatoria

Cada módulo funcional mantiene, según corresponda:

- `dto`: esquemas Zod, tipos y pruebas de validación.
- `presentation`: controladores HTTP y serialización.
- `application`: casos de uso y coordinación.
- `infrastructure`: repositorios y acceso a PostgreSQL.

Los controladores no contienen SQL. Los servicios no conocen detalles HTTP. Los repositorios no deciden permisos. Se evita `any` en código productivo.

## Componentes cubiertos

- Autenticación y sesiones.
- Configuración de empresa y sucursales.
- Usuarios, roles y permisos.
- Productos, presentaciones y precios.
- Inventario, lotes, vencimientos, FEFO y mermas.
- Proveedores y compras.
- Clientes, POS, ventas, devoluciones y comprobantes internos.
- Caja y turnos.
- Transferencias inter-almacén.
- Reportes operativos.

## Infraestructura transversal

- `PrismaService` y `DatabaseModule`.
- Validación compartida con `parseInput`.
- Guards y decoradores de seguridad.
- Filtro global de excepciones.
- Contratos compartidos frontend/backend.
- Docker Compose para desarrollo y pruebas.
- Codespaces mediante `.devcontainer`.
- PostgreSQL 16 temporal para pruebas SQL.

## Validaciones disponibles

```bash
pnpm db:test
pnpm --filter @abarrotes/contracts build
pnpm --filter @abarrotes/api build
pnpm --filter @abarrotes/api test -- --runInBand
pnpm --filter @abarrotes/web build
```

`pnpm db:test` debe ejecutar cada archivo de `database/tests` una sola vez, detenerse ante el primer error SQL y eliminar el PostgreSQL temporal al finalizar.

## Estado verificado

- Migraciones `0001`–`0015` versionadas; `0001`–`0013` ejecutadas previamente en PostgreSQL 16 desde una base vacía.
- Smoke tests y contratos SQL aprobados.
- 23 suites y 59 pruebas API aprobadas.
- Builds de contracts, API y web aprobados.
- Autenticación y acceso al panel comprobados en Codespaces.

## Definición de terminado

Una funcionalidad se considera terminada cuando:

1. Respeta las capas y límites de sucursal.
2. Compila en TypeScript estricto.
3. Incluye pruebas de DTO, servicio o integración apropiadas.
4. No introduce regresiones en las pruebas existentes.
5. Mantiene integridad transaccional en PostgreSQL.
6. Actualiza documentación y contratos SQL cuando cambia el modelo.
7. Reporta únicamente resultados de pruebas realmente ejecutadas.

## Trabajo aún no cubierto

- Escenarios de integración completos de transferencias con datos.
- Concurrencia y reintentos simultáneos.
- End-to-end de navegador para flujos críticos.
- Pruebas de carga y revisión de seguridad previa a producción.

## Exclusión explícita

La facturación electrónica y la integración SUNAT no pertenecen al alcance actual ni a los incrementos próximos. Se desarrollarán, si se aprueban, en una etapa futura lejana con requisitos y validación independientes.
