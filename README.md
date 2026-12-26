# Tienda de café: checkout con tarjeta

Aplicación para comprar un producto pagando con tarjeta en el ambiente de pruebas de una pasarela de pago. Este repo es
el punto de entrada: enlaza el código, el diseño y las decisiones.

> En construcción. El modelo de datos final, la cobertura y la colección de Postman se añaden a medida que existan.

## Desplegado

| Qué                     | Dirección                                           |
| ----------------------- | --------------------------------------------------- |
| Tienda                  | <https://d1cgnn4sv3ibz2.cloudfront.net>             |
| API                     | <https://d1yuvdrewdegqi.cloudfront.net/v1/products> |
| Documentación de la API | <https://d39bz24p8ynysa.cloudfront.net>             |

## Levantar en local

Solo hace falta Docker:

```sh
docker compose up --build   # web en http://localhost:5173 y API en http://localhost:3000/v1
```

El código se toma de los repositorios publicados. Las llaves de prueba de la pasarela, solo necesarias para comprar, van
en un `.env` junto a `docker-compose.yml`:

```sh
PAYMENT_API_URL=
PAYMENT_PUBLIC_KEY=
PAYMENT_PRIVATE_KEY=
PAYMENT_INTEGRITY_SECRET=
TOKEN_SECRET=          # cualquier cadena larga al azar
```

En AWS la web se sirve desde S3 con CloudFront y la API corre en Lambda como imagen de contenedor, sin servidores que
mantener y con permisos temporales por rol. Las imágenes sirven para correr lo mismo en local o en un servidor propio.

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
