# Arquitectura del sistema

## Estilo

Monolito modular con Clean Architecture y CQRS ligero. Los módulos se despliegan juntos inicialmente, pero mantienen límites claros para permitir una futura extracción.

## Reglas de dependencia

1. `domain` no depende de NestJS, Prisma ni infraestructura.
2. `application` depende de dominio y define puertos.
3. `infrastructure` implementa puertos y acceso a datos.
4. `presentation` expone REST y llama casos de uso.
5. Un módulo no importa implementaciones internas de otro módulo.

## Persistencia

- Lecturas y catálogos: Prisma.
- Comandos transaccionales: funciones/procedimientos PostgreSQL.
- Migraciones SQL versionadas en `database/migrations`.
- Cada comando incluye `requestId` UUID para idempotencia.

## Seguridad

Contraseñas Argon2id, access token corto, refresh token persistido como hash, autorización por permiso y sucursal, y auditoría de operaciones sensibles.

## Módulos

Autenticación, seguridad, configuración, personas, productos, inventario, compras, ventas, caja, comprobantes, reportes y auditoría.
