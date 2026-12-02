# ADR-001: Monolito modular

## Estado

Aceptada.

## Contexto

Ventas, inventario, compras y caja requieren consistencia transaccional y comparten un modelo de negocio en evolución.

## Decisión

Implementar una API NestJS como monolito modular. Las escrituras críticas se realizan mediante procedimientos PostgreSQL y las lecturas mediante Prisma.

## Consecuencias

El despliegue es único y las transacciones son locales. Los límites modulares deben respetarse para permitir separar servicios en el futuro. El sistema ya contiene módulos de autenticación, configuración, seguridad, productos, precios, inventario, lotes, compras, proveedores, ventas, caja, transferencias y reportes. La facturación electrónica está diferida según ADR-003.
