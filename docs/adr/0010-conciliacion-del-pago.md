# ADR-0010: Conciliar al consultar y cada minuto, y no liberar a ciegas

Estado: aceptada (2026-12-25)

## Contexto

El cobro nace pendiente y la respuesta puede perderse. La pasarela no permite configurar avisos en la cuenta de pruebas
(es compartida), y no evita cobros repetidos ([ADR-0003](0003-un-solo-cobro.md)).

## Decisión

- Se pregunta por referencia al consultar la compra (como mucho cada 3 s) y con una tarea cada minuto.
- Sin rastro del cobro, a los 15 minutos la compra termina en `ERROR` y se libera la unidad; a las 24 h se mira otra vez.
  Ante un rechazo definitivo no se espera: se confirma en la misma petición.
- Si la búsqueda falla o el importe no coincide, **no** se libera: a la hora se avisa y se resuelve a mano.
- Las llaves y el secreto de la clave de compra viven en Parameter Store, creados a mano; en local, en el entorno.

## Consecuencias

- A favor: Toda reserva termina aunque el comprador cierre la pestaña, y nunca se revende algo que quizá ya se cobró.
- En contra: Una compra atascada mantiene la unidad apartada hasta que alguien la revise.
- En contra: Las alarmas se ven en CloudWatch; no envían correo.
