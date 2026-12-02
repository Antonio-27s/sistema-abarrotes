# ADR-002: Identificadores

## Estado
Aceptada.

## Decisión
- PK interna: `bigint generated always as identity`.
- Código de negocio: string con restricción única.
- Identificador público: UUID.
- Catálogos oficiales estables: código string como PK.

Las APIs no expondrán IDs secuenciales salvo en referencias internas autenticadas estrictamente necesarias.
