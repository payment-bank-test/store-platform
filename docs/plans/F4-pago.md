# F4: Compra y pago con tarjeta

Estado: **aprobado** (2026-12-25), revisado por un crítico independiente

## Objetivo y alcance

`POST /transactions`, `POST /transactions/{id}/payment`, `GET /transactions/{id}` y conciliación programada, según el
contrato. Incluye guardar cliente y entrega. Fuera: las consultas de cliente y entrega (F5), la web (F6), avisos de la
pasarela (la cuenta es compartida) y otros medios de pago.

## Punto de partida

- Solo existe el catálogo; `AppError` tiene un código (`api/src/shared/domain/errors.ts:2`) y el filtro, cuatro
  (`api/src/shared/infrastructure/problem.filter.ts:5-10`).
- `Product` ya tiene `reservedUnits` (`api/src/catalog/domain/product.ts:8`); el rol de la Lambda solo puede leer
  (`infra/stack/data.tf`). La Lambda corta a los 15 s y la API limita a 20 peticiones por segundo (`infra/stack/api.tf`).
- Diseño aprobado, ADR-0003, 0005 y 0008. El ambiente de pruebas aprobó tres cobros simultáneos con la misma referencia.

## Invariantes

1. Cada transacción envía el cobro a la pasarela como máximo una vez.
2. `available + reserved + sold` no cambia al comprar; ninguno es negativo.
3. Un estado final no cambia; un resultado repetido o tardío no produce efectos.
4. El importe lo calcula el servidor y queda fijado al crear la compra.
5. Número y CVC no llegan a la API, a los registros ni a la base.
6. Ante una duda nunca se libera la reserva ni se reenvía: se consulta.
7. Toda reserva termina consumida o liberada sin depender del navegador.
8. Sin la clave de la compra no se lee ni se paga nada de ella.
9. Las llaves de la pasarela y el secreto de la clave de compra no están en el repositorio, en variables de la Lambda ni
   en el estado de Terraform.

## Diseño

```text
checkout/{domain, application, infrastructure}
application: createTransaction · payTransaction · settleTransaction · reconcilePending
puertos:     TransactionRepository · PaymentGateway · PaymentMethodStrategy (ADR-0008)
```

- **Tablas:** `transactions`, `customers`, `deliveries`, `idempotency` (con caducidad). Índice disperso sobre las
  transacciones con cobro enviado y sin resultado, para conciliar sin recorrer la tabla.
- **Crear:** una sola escritura atómica guarda las cuatro cosas. La clave de idempotencia se guarda como hash, con el
  hash del cuerpo. Si ya no hay unidades: `409 OUT_OF_STOCK` (sin reservar).
- **Pagar:** primero carga las llaves. Luego una escritura atómica marca `payment_started_at` y el hash de la clave de
  pago (si no existe y sigue `PENDING`) y reserva (si hay). Solo quien gana llama a la pasarela: referencia = id de la
  transacción, 8 s de espera y **cero reintentos**. Responde 202. Solo ante un rechazo definitivo busca en la misma petición, para liberar la unidad enseguida.
- **Conflictos de escritura:** se leen las causas por posición. Solo una condición incumplida es una regla de negocio; un
  `TransactionConflict` se reintenta hasta 3 veces. Si persiste, no cambia nada: el pago ya enviado responde 202
  `PENDING` y la creación, `IDEMPOTENCY_IN_PROGRESS`.
- **Cerrar** (`settle`, único camino hacia un estado final): transacción, stock y entrega (`ASSIGNED` o `CANCELLED`) en
  una sola escritura condicionada a `PENDING`. Antes se comprueban referencia, importe y moneda.
- **Conciliar:** al consultar (como máximo cada 3 s por transacción) y cada minuto con EventBridge: hasta 10 pendientes
  por pasada, de 5 en 5, 3 s de espera, las más antiguas primero. `lambda.ts` distingue el evento programado.
- **Llaves y secreto:** SSM Parameter Store cifrado, creados a mano; la Lambda los guarda 5 minutos en memoria.
- **Validación de entrada:** esquemas `zod` en el borde HTTP, comprobados contra el contrato.

## Estado × suceso

| Suceso                         | PENDING sin enviar    | PENDING enviada                             | Final                |
| ------------------------------ | --------------------- | ------------------------------------------- | -------------------- |
| Pago con la misma clave        | —                     | 202 con el estado actual                    | 202 con el estado    |
| Pago con otra clave            | Marca y reserva       | 409 `PAYMENT_ALREADY_STARTED`               | 409                  |
| Pago sin unidades              | 409 `OUT_OF_STOCK`    | (según la clave)                            | (según la clave)     |
| Resultado aprobado             | Registro, sin efectos | Consume reserva y asigna entrega            | Nada, se registra    |
| Rechazado, error o anulado     | Registro, sin efectos | Libera reserva y cancela entrega            | Nada, se registra    |
| Pendiente o estado desconocido | —                     | Sigue pendiente                             | Nada                 |
| Timeout, 429 o 5xx al cobrar   | —                     | Sigue pendiente                             | —                    |
| Rechazo definitivo (otro 4xx)  | —                     | Se anota; al conciliar, si no está, `ERROR` | —                    |
| La búsqueda falla              | —                     | Sigue pendiente                             | —                    |
| La búsqueda no encuentra nada  | —                     | A los 15 min, `ERROR` y libera              | Se revisa a las 24 h |
| No coincide importe o moneda   | —                     | No se aplica; queda atascada                | —                    |

**Atascada:** si pasa 1 hora sin resultado (llave mala, búsqueda caída, importe distinto), se registra, salta una alarma y
se resuelve a mano. No se libera a ciegas.

## Matriz de caminos

| Camino                               | Defensa                                                    |
| ------------------------------------ | ---------------------------------------------------------- |
| Doble clic, dos pestañas, reintento  | Marca condicional y hash de la clave de pago (inv. 1)      |
| Dos compras de la última unidad      | Condición `available > 0` en la misma escritura            |
| Consulta y tarea a la vez            | Condición `PENDING`: solo una aplica                       |
| La Lambda muere antes de llamar      | No se encuentra nada y se libera a los 15 min              |
| La Lambda muere antes de guardar     | La conciliación recupera el resultado por referencia       |
| SSM falla                            | Se carga antes de marcar: no queda nada reservado          |
| Misma clave de creación, otro cuerpo | `409 IDEMPOTENCY_KEY_REUSED`; caducada se puede reutilizar |
| Datos inválidos o campos de más      | `422` antes de escribir nada                               |
| Clave de compra ausente o ajena      | `401` / `404`, comparación en tiempo constante (inv. 8)    |
| Token de aceptación usado            | La pasarela rechaza → `ERROR`; la web crea otra compra     |
| Secretos en registros                | No se registran cuerpos, cabeceras ni claves               |
| Consultas en bucle                   | Una búsqueda cada 3 s como máximo y límite de la API       |

## Cómo falla en producción

1. La pasarela se vuelve lenta: compras pendientes y unidades reservadas hasta que responda la conciliación.
2. La tarea programada deja de correr: alarma por falta de invocaciones, además de la de errores y la de atascadas.
3. El cobro aparece después de liberar la reserva: la revisión de las 24 h lo detecta y avisa; se resuelve a mano.

**Riesgos aceptados:** se pueden crear compras sin pagarlas (solo limita la tasa de la API); una compra sin pagar conserva
su precio; las alarmas se ven en CloudWatch, sin correo.

## Criterios de aceptación

- 10 pagos simultáneos de una compra hacen exactamente 1 llamada a la pasarela.
- 10 compradores de la última unidad producen 1 reserva.
- Cerrar dos veces no cambia los contadores.
- Los registros de las pruebas no contienen tokens, claves ni datos de tarjeta.
- En el ambiente de pruebas: una compra aprobada baja el stock y una rechazada lo deja igual.

## Opciones

| Cómo conciliar                 | A favor                | En contra                             |
| ------------------------------ | ---------------------- | ------------------------------------- |
| **Consulta + tarea** (elegida) | Cumple el invariante 7 | Una regla programada y un índice más  |
| Solo al consultar              | Menos piezas           | Si cierra la pestaña, queda reservado |
| Avisos de la pasarela          | Inmediato              | La cuenta es compartida: no se puede  |

## Pasos (prueba primero en cada uno)

1. Sonda del ambiente de pruebas: con qué llave se cobra, que la búsqueda encuentre un cobro recién creado y qué
   responde con una llave equivocada.
2. Dominio: estados, clave de compra, traducción de resultados.
3. Repositorio DynamoDB, con pruebas de concurrencia reales contra DynamoDB Local.
4. Casos de uso con una pasarela falsa; después el adaptador HTTP.
5. Rutas, errores y prueba contra el contrato.
6. `infra`: tablas, índice, permisos, regla y lectura de SSM. `plan`, permiso y `apply`.
7. Desplegar y comprar con la tarjeta aprobada y con la rechazada. Revisión adversarial y ADR.
