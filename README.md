# Tienda de café: checkout con tarjeta

Aplicación para comprar un producto pagando con tarjeta en el ambiente de pruebas de una pasarela de pago. Este repo es
el punto de entrada: enlaza el código, el diseño y las decisiones.

> En construcción. Las URL desplegadas, el modelo de datos final, la cobertura, Swagger y la colección de Postman se
> añaden a este README a medida que existan.

## Repositorios

| Repo                                                          | Contenido                             |
| ------------------------------------------------------------- | ------------------------------------- |
| [`contracts`](https://github.com/payment-bank-test/contracts) | OpenAPI, catálogo de errores y mock   |
| [`api`](https://github.com/payment-bank-test/api)             | API en NestJS, arquitectura hexagonal |
| [`web`](https://github.com/payment-bank-test/web)             | SPA en React y Redux Toolkit          |
| [`infra`](https://github.com/payment-bank-test/infra)         | Terraform para AWS                    |

## Documentación

- [Diseño del checkout](docs/superpowers/specs/2026-12-23-checkout-design.md)
- [Reglas de ingeniería](docs/reglas-de-ingenieria.md)
- [Decisiones de arquitectura](docs/adr/)
- [Planes por etapa](docs/plans/)
- [Tablero de trabajo](https://github.com/orgs/payment-bank-test/projects/1)
