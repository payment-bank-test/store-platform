# F3: catálogo y stock

Estado: **aprobado** (2026-12-24) · Issues: `api` #2 (e `infra` para la tabla)

## Objetivo

`GET /v1/products`, `GET /v1/products/{id}` y `GET /v1/stock/{product_id}` funcionando con datos reales, en local y
desplegados. Fuera de alcance: reservar stock y pagar (F4) y las pantallas (F6).

## Contexto

La API solo tiene la sonda (`api/src/app.module.ts:4`) y ya sirve bajo `/v1` con `helmet` (`api/src/app.ts:7-13`). La
Lambda solo puede escribir registros (`infra/stack/api.tf:39`). El contrato define las tres rutas y sus errores.

## Modelo

Tabla `coffee-store-products`, clave `id`: `name`, `description`, `image_url`, `price_in_cents`, `available_units`,
`reserved_units`. Las demás tablas se crean con la feature que las usa.

## Diseño

```text
catalog/
  domain          Product y cálculo de importes (producto + tarifa base + envío)
  application     ListProducts, GetProduct, GetStock (devuelven Result) · puerto ProductRepository
  infrastructure  controlador · repositorio DynamoDB
shared/           Result → problem+json · validación del identificador
```

- Las tarifas son configuración: `BASE_FEE_IN_CENTS` y `DELIVERY_FEE_IN_CENTS`. Si faltan o no son enteros, la API no
  arranca.
- Siembra: un script en `api` con tres cafés; el de Sierra Nevada con dos unidades, para poder mostrar «agotado».
- Local: `docker compose up` levanta DynamoDB Local.

## Invariantes

1. Lo disponible y lo reservado nunca es negativo.
2. Volver a sembrar no cambia el stock de un producto que ya existe.
3. Los importes los calcula el servidor, y el total es la suma de sus tres partes.
4. Ninguna respuesta se sale del contrato: sin campos de más ni errores sin `code`.
5. Un error inesperado no muestra detalles internos.
6. La Lambda solo puede leer esta tabla, nada más.

## Matriz de caminos

| Camino                          | Riesgo                            | Defensa                                                                   |
| ------------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| Sembrar dos veces o tras ventas | Se pisa el stock (inv. 2)         | Escritura «solo si no existe»; prueba contra DynamoDB Local               |
| Identificador mal formado       | Consulta inútil o error 500       | 400 antes de consultar                                                    |
| Producto inexistente            | Respuesta vacía                   | 404 `NOT_FOUND`                                                           |
| Catálogo vacío                  | Error                             | 200 con lista vacía                                                       |
| Ítem incompleto en la tabla     | Sale al cliente (inv. 4)          | El repositorio valida al leer; falla con 500 y queda registrado           |
| La base no responde             | Se filtran detalles (inv. 5)      | 500 `INTERNAL_ERROR` genérico con `request_id`                            |
| Lectura durante una reserva     | Dato viejo                        | Lectura consistente en producto y stock; la compra la decide la condición |
| Ruta inexistente                | Error fuera del contrato (inv. 4) | Filtro global que responde `problem+json`                                 |
| Varias páginas al leer la tabla | Faltan productos                  | Seguir la paginación de DynamoDB hasta el final                           |

## Pruebas

Primero en rojo: reglas e importes (unitarias), repositorio contra DynamoDB Local, y las tres rutas validando cada
respuesta contra el OpenAPI de `contracts`. El CI levanta DynamoDB Local como servicio.

## Opciones

| Acceso a DynamoDB                                 | A favor                   | En contra                          |
| ------------------------------------------------- | ------------------------- | ---------------------------------- |
| **SDK de AWS con `DocumentClient`** (recomendada) | Sin capas, control exacto | Las expresiones se escriben a mano |
| Un ODM (ElectroDB, Dynamoose)                     | Menos código repetido     | Otra cosa que aprender y explicar  |

## Pasos

1. `api`: dominio, casos de uso, repositorio, rutas y siembra.
2. `infra`: la tabla, el permiso de lectura y las variables; `plan` para revisar.
3. Aplicar, sembrar en AWS y fusionar, cada cosa con tu permiso.
