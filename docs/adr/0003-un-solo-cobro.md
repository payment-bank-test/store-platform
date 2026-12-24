# ADR-0003: Un solo intento de cobro por transacción

Estado: aceptada (2026-12-23)

## Contexto

Se comprobó que la pasarela no garantiza unicidad bajo concurrencia: tres envíos simultáneos con la misma referencia crearon tres cobros.

## Decisión

Antes de llamar a la pasarela, una escritura condicional marca la transacción y reserva la unidad; quien pierde la condición no llama. Ante una respuesta incierta no se reenvía: se busca por referencia y se concilia.

## Consecuencias

- A favor: Un doble clic, un reintento o dos pestañas no cobran dos veces.
- En contra: Si el envío se pierde antes de llegar, la transacción termina en error y la persona debe empezar otra.
