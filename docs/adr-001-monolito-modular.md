# ADR-001: Monolito modular

## Estado
Aceptada.

## Contexto
Ventas, inventario, compras y caja requieren consistencia transaccional y comparten un modelo de negocio en evolución.

## Decisión
Implementar una API NestJS como monolito modular. Las escrituras críticas se realizan mediante procedimientos PostgreSQL y las lecturas mediante Prisma.

## Consecuencias
El despliegue inicial es simple y las transacciones son locales. Los límites modulares deberán respetarse para permitir separar servicios en el futuro.
