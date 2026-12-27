# Plan API: consultas como casos de uso y reglas en el dominio

Estado: aprobado (2026-12-27)

## Problema

- Las consultas van del controlador al repositorio (`transactions.controller.ts`, `purchase-data.controller.ts`,
  `catalog.controller.ts`): buscar, conciliar y comprobar de quién es un dato se decide en HTTP.
- «Ya se envió», «es el mismo intento» y «qué pasa con stock y entrega al cerrar» se deciden fuera del dominio
  (`pay-transaction.ts`, `dynamo-transaction.repository.ts`).
- Los ADR-0001 y 0008 prometen módulos, pruebas y garantías que no existen.

## Invariantes

1. La API responde igual: mismos códigos, cuerpos y orden de comprobaciones.
2. Con una clave ajena, `GET /transactions/{id}` no lee la compra; lo ajeno y lo inexistente responden igual.
3. Las escrituras condicionales no cambian: mismas condiciones y expresiones.
4. Aprobada: la unidad se vende y la entrega se asigna. Cualquier otro final: se libera y se cancela.

## Diseño

- **`application`:** `getTransaction`, `getCustomer`, `getDelivery` y `listProducts`. Los tres primeros devuelven
  `Result`; `getTransaction` compara la clave antes de leer y encadena buscar y conciliar con `chain()`. El controlador
  sigue validando el formato. El pago **conserva** su comprobación actual, para que no cambie el orden 404/400.
- **`domain`:** funciones puras `isSent`, `markSent`, `isSameAttempt` y `settlementEffects(status)`. El adaptador solo
  traduce los efectos a expresiones de DynamoDB.
- **ADR:** corregir el texto con la fecha, y anotar el tipo de retorno de `wireMethod` para que un método de pago sin
  traducción deje de compilar, como dice el ADR-0008.

## Caminos a cuidar

| Camino                                  | Defensa                                |
| --------------------------------------- | -------------------------------------- |
| Consulta sin clave o con id mal formado | el controlador la corta, como hoy      |
| Cliente o entrega de otra compra        | `NOT_FOUND` desde el caso de uso       |
| Falla la pasarela al consultar          | `checkTransaction` ya lo atrapa        |
| Cierre repetido o carrera               | la condición de la escritura no cambia |
| Pagar con clave ajena y cuerpo inválido | sigue respondiendo 404                 |

## Fuera de alcance

Plazos de conciliación, caducidad de claves, `unwrap`/`UUID` compartidos y la composición de la tarea de cada minuto.

## Pasos

1. Antes de tocar (deben pasar ya): códigos y cuerpos de las consultas; 404 al pagar con clave ajena y cuerpo inválido; y
   una instantánea de lo que se escribe al cerrar (aprobada, rechazada y sin rastro).
2. Pruebas en rojo de las funciones de dominio y de los casos de uso.
3. Mover la lógica. Ninguna prueba actual se edita.
4. `pnpm check`, recorrido de Postman contra el sistema local, PR y despliegue.
