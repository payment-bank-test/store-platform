# ADR-0002: Lambda y DynamoDB

Estado: aceptada (2026-12-23)

## Contexto

Tráfico bajo e irregular, con presupuesto mínimo. Alternativas: contenedor con PostgreSQL en RDS (coste fijo) o PostgreSQL externo (la base queda fuera de la nube desplegada).

## Decisión

API en Lambda detrás de API Gateway, datos en DynamoDB, SPA en S3 con CloudFront. Las invariantes de stock se garantizan con escrituras condicionales y `TransactWriteItems`.

## Consecuencias

- A favor: Sin coste en reposo y sin servidores que administrar.
- En contra: Arranque en frío, y las consultas se diseñan por patrón de acceso: no hay joins.
