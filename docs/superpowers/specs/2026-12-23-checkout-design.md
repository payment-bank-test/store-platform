# Diseño: checkout con tarjeta para una tienda de café

Fecha: 2026-12-23 · Estado: aprobado (plan general); cada feature tiene además su propio plan.

## Intención

Una tienda de café colombiano de origen donde una persona compra un producto pagando con tarjeta (ambiente de pruebas),
entrega sus datos de envío, ve el resultado y vuelve al producto con las unidades actualizadas.

**Éxito:** el flujo completo funciona desplegado; nunca se cobra dos veces ni se vende lo que no hay; cobertura > 80 % en
API y web; quien lo evalúa lo levanta en local sin credenciales privadas.

**Fuera de alcance:** cuentas de usuario, carrito, panel de administración, alta de productos, otros medios de pago, IA
dentro del producto.

## Enfoques considerados

| Enfoque                        | A favor                                                          | En contra                                   |             |
| ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------- | ----------- |
| Monolito modular hexagonal     | Fácil de probar, desplegar y explicar; límites reales por módulo | No muestra comunicación entre servicios     | **Elegido** |
| Dos servicios (tienda y pagos) | Aísla el pago                                                    | Más infraestructura y modos de fallo        |             |
| Un servicio por recurso        | Escala por separado                                              | Coste desproporcionado para cuatro recursos |             |

Datos: **DynamoDB + Lambda** frente a PostgreSQL en RDS (coste fijo) y PostgreSQL externo (la base queda fuera de la nube
desplegada).

## Arquitectura

```
Navegador ── CloudFront ── S3 (SPA React + Redux)
   │  └─ tokeniza la tarjeta ──────────────► Pasarela de pago
   └── API Gateway ── Lambda (NestJS) ─────► Pasarela de pago
                        └── DynamoDB
                EventBridge (cada minuto) ──► conciliación de pagos pendientes
```

Módulos: `catalog`, `checkout`, `customers`, `deliveries`, cada uno con `domain` (puro), `application` (casos de uso con
`Result`, y puertos) e `infrastructure` (HTTP, DynamoDB, pasarela).

## API

| Método y ruta                                 | Hace                                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `GET /products`, `GET /products/{id}`         | Catálogo con unidades disponibles                                                                                            |
| `POST /transactions` (`Idempotency-Key`)      | Crea cliente, datos de entrega y transacción `PENDING` con número; calcula el total y entrega el `access_token` de la compra |
| `POST /transactions/{id}/payment`             | Recibe token de tarjeta y aceptaciones; reserva stock y envía el cobro                                                       |
| `GET /transactions/{id}`                      | Estado; si sigue pendiente, lo concilia con la pasarela                                                                      |
| `GET /customers/{id}`, `GET /deliveries/{id}` | Consulta                                                                                                                     |
| `GET /stock/{product_id}`                     | Unidades disponibles y reservadas                                                                                            |

Errores `application/problem+json` con `code` estable. El correo y el teléfono se devuelven enmascarados. El contrato del repo
`contracts` es la referencia detallada.

### Acceso sin inicio de sesión

Un identificador no basta como permiso (OWASP API1, acceso a objetos sin autorización). Al crear la transacción la API
entrega un `access_token`, que se exige en la cabecera `X-Transaction-Token` para consultarla, pagarla y ver su cliente y
su entrega. Es el HMAC del identificador de la transacción con un secreto del servidor: no se guarda y se compara en tiempo
constante. Sin cabecera responde `401`; con un token ajeno, `404`. Como repetir la creación devuelve el token, la
`Idempotency-Key` es un UUID v4 secreto, válido 24 horas.

## Datos

Una tabla por recurso: `products` (`available`, `reserved`), `transactions`, `customers`, `deliveries`. Las claves de
idempotencia caducan por TTL. Los cambios que tocan stock y transacción van juntos en `TransactWriteItems` con condiciones.
El dinero son enteros en centavos.

## Estados de una transacción

`PENDING` → `APPROVED` | `DECLINED` | `ERROR` | `VOIDED` (finales, no cambian).

1. Crear: `PENDING`, sin tocar stock.
2. Pagar: en una sola escritura condicional se marca `paymentStartedAt` (solo si no existe) y se reserva una unidad (solo si
   hay). Quien pierde la condición no llama a la pasarela.
3. Resultado: `APPROVED` consume la reserva y asigna la entrega; los demás la liberan. Condición: seguir en `PENDING`.
4. Respuesta incierta (timeout o corte): **no se reenvía**. Se busca por referencia en la pasarela y se aplica lo que haya.

## Invariantes

1. Un intento de pago por transacción llega a la pasarela como máximo una vez.
2. `available + reserved + vendidas` es constante; `available` nunca es negativo.
3. Un estado final no cambia; un resultado repetido o tardío no produce efectos.
4. El importe lo calcula el servidor (producto + tarifa base + envío); el cliente no lo envía.
5. Número y CVC no llegan a nuestra API, ni a registros, ni a almacenamiento del navegador.
6. Toda reserva termina consumida o liberada, aunque el comprador cierre la pestaña.

## Comportamiento verificado del ambiente de pruebas (2026-12-23)

- La tokenización desde el navegador es posible (CORS abierto).
- Cada token de aceptación sirve **una sola vez**: se pide de nuevo en cada intento.
- El cobro nace `PENDING`; las dos tarjetas de prueba resolvieron en ~1–5 s (aprobada y declinada).
- **La pasarela no garantiza unicidad bajo concurrencia:** tres envíos simultáneos con la misma referencia crearon tres
  transacciones (las tres aprobadas con la tarjeta de aprobación). Tras una aprobada, un envío posterior se rechaza; tras
  una declinada, se admite. Por eso el invariante 1 lo garantiza nuestra API.
- La búsqueda por referencia (llave privada) devuelve el estado, así que sirve para conciliar.

Por verificar: tokenización cifrada (JWE) en este ambiente.

## Web

Cinco pasos: producto → modal (tarjeta, entrega) → resumen en _backdrop_ (capa trasera y delantera) → resultado →
producto. Móvil primero (375×667). Redux Toolkit; se persiste paso, datos de entrega, id y token de la transacción y marca con
últimos 4 dígitos. Al recargar con una transacción en curso se consulta su estado; antes de eso no se vuelve a cobrar. Si
la recarga ocurre antes de pagar, se pide la tarjeta otra vez. El diseño visual se decide aparte, en Pencil.

## Queda a criterio de quien construye

Nombres internos, forma de los índices, textos de la interfaz y configuración de Lambda.
