# ADR-002: Identificadores

## Estado

Aceptada.

## Decisión

- PK interna: `bigint generated always as identity`.
- Código de negocio: string con restricción única.
- Identificador público: UUID.
- Catálogos oficiales estables: código string como PK.

Las APIs no exponen IDs secuenciales salvo en referencias internas autenticadas estrictamente necesarias. Ventas y transferencias utilizan UUID público; los catálogos oficiales conservan códigos string. Los valores `bigint` provenientes de PostgreSQL se normalizan antes de incorporarse a JWT o respuestas JSON.
