# Plan: pasos encadenados en crear y pagar

Estado: aprobado (2026-12-26)

## Problema

[ADR-0001](../adr/0001-monolito-modular.md) dice que los casos de uso encadenan pasos con `Result`. Hoy devuelven
`Result`, pero salen con `if` sucesivos: `andThen` (`api/src/shared/domain/result.ts`) solo lo llama su prueba.

## Invariantes

1. Solo se llama a la pasarela si **esta** petición ganó la reserva (`startPayment` = `started`), y una vez.
2. Enviado el cobro, la respuesta nunca es un error.
3. Misma clave y cuerpo devuelven la misma compra; otro cuerpo, `IDEMPOTENCY_KEY_REUSED`.
4. Si las llaves de la pasarela no cargan, no se aparta nada.
5. La API responde igual que hoy: mismos códigos y mismos cuerpos.

## Diseño

`andThen` anidado se lee de dentro hacia fuera. Se cambia por `chain()`, unas 15 líneas con `andThen`, `orElse` y un
cierre `done()`. No captura excepciones: siguen subiendo como hoy.

```ts
// pagar
chain(findPurchase(id))
  .andThen(onlyUnsent) //  si ya se envió: error ALREADY_SENT con la compra ya leída
  .andThen(reserve) //     prepare, llaves (ready) y startPayment; entrega un tipo Reserved
  .andThen(send) //        solo acepta Reserved; nunca devuelve error
  .orElse(replay) //       convierte ALREADY_SENT; deja pasar los demás errores
  .done();

// crear: antes, igual que hoy, un solo `now`, el secreto del token y la clave ya usada
chain(findProduct(input.productId)).andThen(buildPurchase).andThen(save).done();
```

- «Ya se envió» viaja por la **vía de error**, así que no puede llegar a `send`.
- `send` exige `Reserved`, que solo produce `reserve`: saltarse la reserva no compila.
- `ALREADY_SENT` no es un código de la API: `orElse` lo sustituye y el tipo de retorno no lo admite.
- Solo se relee la compra cuando otra petición ganó la reserva.

## Caminos a cuidar

| Camino                                   | Defensa                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| Compra ya enviada o cerrada              | `onlyUnsent` corta antes de pedir llaves; `replay`                           |
| Otra petición gana la reserva            | `reserve` devuelve `ALREADY_SENT`; `replay` relee                            |
| `busy` o sin stock                       | error; no se llama a la pasarela                                             |
| `startPayment` lanza (quizá ya escribió) | la excepción sube, sin convertirse en error; repetir o conciliar lo resuelve |
| Falla la pasarela tras reservar          | `send` conserva su `try/catch`, con `await` dentro                           |
| Dos creaciones con la misma clave        | `save` relee la clave (`key-taken`); con `busy` no                           |

## Alternativas descartadas

- **`neverthrow`:** dependencia nueva para lo que ya existe.
- **Anidar el `andThen` actual:** cumple, pero cuesta leerlo.
- **Que `reserve` devuelva éxito con una marca de «ya enviado»:** `send` tendría que mirarla; si se olvida, cobra dos veces.

## Pasos

1. Antes de tocar el código, pruebas que fijen lo de hoy (deben pasar ya):
   - perder la carrera (lectura vieja forzada), con otra clave y con la misma;
   - `busy` al pagar: `IDEMPOTENCY_IN_PROGRESS` y cero llamadas a la pasarela;
   - repetir un pago con las llaves caídas devuelve el estado;
   - `key-taken` al crear.
2. Pruebas de `chain` en rojo y luego `result.ts`.
3. Crear; después pagar. Ninguna prueba actual se edita.
4. `pnpm check`, compra contra el sistema local con la colección de Postman, PR y despliegue.

Fuera de alcance: conciliación, consultas, controladores e infraestructura.
