# Tienda de café: checkout con tarjeta

Aplicación para comprar un producto pagando con tarjeta en el ambiente de pruebas de una pasarela de pago. Este repo es
el punto de entrada: enlaza el código, el diseño y las decisiones.

La tienda vende café de origen. Se elige una bolsa, se paga con tarjeta, y al aprobarse el cobro se descuenta el stock
y se asigna la entrega. Recargar en cualquier punto retoma la compra sin volver a cobrar.

## Desplegado

| Qué                     | Dirección                                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Tienda                  | <https://d1cgnn4sv3ibz2.cloudfront.net>                                                                                 |
| API                     | <https://d1yuvdrewdegqi.cloudfront.net/v1/products>                                                                     |
| Documentación de la API | <https://d39bz24p8ynysa.cloudfront.net>                                                                                 |
| Colección Postman       | [`contracts/postman/collection.json`](https://github.com/payment-bank-test/contracts/blob/main/postman/collection.json) |

## Cómo probarla

| Tarjeta               | Resultado |
| --------------------- | --------- |
| `4242 4242 4242 4242` | Aprobada  |
| `4111 1111 1111 1111` | Rechazada |

Cualquier fecha futura y CVC de tres dígitos. Es un ambiente de pruebas: no usar tarjetas reales.

## Arquitectura

```mermaid
flowchart LR
  N[Navegador] -->|archivos| CF1[CloudFront + S3]
  N -->|/v1| CF2[CloudFront] --> G[API Gateway] --> L[Lambda: NestJS en contenedor]
  N -->|número y CVC| P[Pasarela de pago]
  L -->|cobro y consulta| P
  L --> D[(DynamoDB)]
  E[EventBridge: cada minuto] --> L
```

- **API:** monolito modular hexagonal (`domain`, `application`, `infrastructure`); los casos de uso devuelven un `Result`
  en vez de lanzar (ROP). ESLint impide que las capas internas importen las externas.
- **Web:** React y Redux Toolkit (RTK Query), primero para móvil desde 375 px.
- **Un solo cobro:** la clave de idempotencia se guarda antes de enviar; si no hay respuesta, se consulta por referencia y
  nunca se reintenta a ciegas. Una tarea concilia cada minuto lo que quede pendiente.

### Flujo de compra

1. `POST /transactions` crea la compra en `PENDING`, con su número, y entrega una clave de acceso.
2. El navegador convierte la tarjeta en un token directamente con la pasarela.
3. `POST /transactions/{id}/payment` reserva una unidad y envía el cobro.
4. Con el resultado, en una sola transacción de base de datos: se cierra la compra, se ajusta el stock y se asigna o
   cancela la entrega.

## Modelo de datos

DynamoDB, una tabla por agregado, pago por uso, con recuperación a un punto en el tiempo y protección contra borrado.

```mermaid
erDiagram
  PRODUCTS ||--o{ TRANSACTIONS : product_id
  TRANSACTIONS ||--|| CUSTOMERS : customer_id
  TRANSACTIONS ||--|| DELIVERIES : delivery_id
  TRANSACTIONS ||--o| IDEMPOTENCY : transaction_id
  PRODUCTS {
    string id PK
    string name
    string description
    string image_url
    number price_in_cents
    number available_units
    number reserved_units
    number sold_units
  }
  TRANSACTIONS {
    string id PK
    string number
    string status "PENDING, APPROVED, DECLINED, ERROR, VOIDED"
    string status_message
    string product_id
    string customer_id
    string delivery_id
    string customer_email
    map amounts "producto, tarifa base, envio y total"
    string payment_started_at
    string payment_key_hash
    string pending "solo mientras hay un cobro por conciliar"
    string next_check_at
    string last_checked_at
    string created_at
    string updated_at
  }
  CUSTOMERS {
    string id PK
    string transaction_id
    string full_name
    string email
    string phone
  }
  DELIVERIES {
    string id PK
    string transaction_id
    string status "AWAITING_PAYMENT, ASSIGNED, CANCELLED"
    string address_line
    string city
    string region
    string notes
    string product_id "al aprobarse"
  }
  IDEMPOTENCY {
    string key_hash PK
    string body_hash
    string transaction_id
    number expires_at "TTL"
  }
```

- **Índice disperso `pending-index`** (`pending`, `next_check_at`): solo contiene las compras por conciliar, así la
  tarea de cada minuto no recorre la tabla.
- **Stock:** `available_units` pasa a `reserved_units` al enviar el cobro, y de ahí a `sold_units` o de vuelta. Las
  condiciones de la escritura impiden vender la misma unidad dos veces.

## Pruebas y cobertura

Jest, medido el 26/12/2026. CI falla por debajo del 80 %.

| Repo  | Pruebas | Sentencias | Ramas   | Funciones | Líneas  |
| ----- | ------- | ---------- | ------- | --------- | ------- |
| `api` | 105     | 96.99 %    | 88.64 % | 97.90 %   | 98.38 % |
| `web` | 71      | 96.58 %    | 87.31 % | 94.63 %   | 97.99 % |

La web añade un recorrido con Playwright en Chromium, Firefox y WebKit, en móvil y escritorio.

## Seguridad

- El número y el CVC no pasan por la API ni se guardan; la API solo recibe el token.
- HTTPS y cabeceras de seguridad (CSP, HSTS y demás): [MDN Observatory](https://developer.mozilla.org/en-US/observatory/analyze?host=d1cgnn4sv3ibz2.cloudfront.net)
  A+ (110), 12 de 12 el 26/12/2026.
- Cada compra tiene su propia clave; un identificador ajeno responde igual que uno inexistente. Datos del comprador
  enmascarados en las consultas.
- Permisos de AWS mínimos por tabla, secretos cifrados en Parameter Store y despliegue con OIDC, sin llaves fijas.
- CI: gitleaks, osv-scanner, semgrep y Trivy.
- [Revisión y riesgos aceptados](docs/seguridad.md).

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
