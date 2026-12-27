# ADR-0008: Una estrategia por método de pago, dentro de la arquitectura hexagonal

Estado: aceptada (2026-12-24)

## Contexto

Hoy solo se paga con tarjeta, pero la pasarela ofrece otros métodos y cada uno pide datos distintos (tarjeta: token y
cuotas; billeteras: teléfono; transferencias: datos del pagador) y puede exigir algo distinto del comprador (nada,
aprobar en el teléfono o ir a otra página). Con los datos de tarjeta sueltos en el contrato y en el caso de uso, sumar un
método obligaría a reescribir ambos.

## Decisión

Se combinan dos ideas, cada una para una pregunta:

| Pregunta                       | Respuesta                                   |
| ------------------------------ | ------------------------------------------- |
| ¿Con qué proveedor se habla?   | Puerto `PaymentGateway` y un adaptador HTTP |
| ¿Cómo se paga con cada método? | Una `PaymentMethodStrategy` por método      |

| Capa             | Contiene                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `domain`         | `PaymentMethod`, unión discriminada por `type`, sin formatos del proveedor                       |
| `application`    | El caso de uso de pago, las estrategias (preparan el cobro) y el puerto de pasarela              |
| `infrastructure` | El adaptador, que traduce cada `PaymentMethod` al formato del proveedor y sus estados al nuestro |

- El caso de uso no cambia según el método: reserva el stock y cobra una sola vez ([ADR-0003](0003-un-solo-cobro.md)).
- Las estrategias se registran en un `Record<PaymentMethod['type'], PaymentMethodStrategy>`: declarar un método sin su
  estrategia no compila.
- La forma de cada método se valida en HTTP; hoy las pruebas del pago cubren la única estrategia (corregido el 2026-12-27).
- El contrato recibe `payment_method`, discriminado por `type`.
- Un estado desconocido del proveedor nunca se interpreta: la transacción sigue pendiente y se concilia.
- **Solo se implementa `CARD`.**

## Alternativas descartadas

- **Solo el adaptador:** cada método nuevo cambia el caso de uso y el contrato.
- **Orquestador con varios proveedores y rutas de respaldo:** hay un solo proveedor, y desviar un cobro sin respuesta a
  otro puede cobrar dos veces.
- **Declarar ya `capture`, `refund` u otros métodos:** el flujo no los usa; serían código sin probar contra nada real.

## Cómo añadir un método

1. Variante en el contrato y en `PaymentMethod`.
2. Su estrategia y su registro.
3. Su traducción en el adaptador.

El compilador señala los pasos 2 y 3 si faltan. Si el método exige una acción del comprador, se añade entonces
`next_action` a la respuesta: es un campo nuevo y no rompe a quien ya consume la API.

## Consecuencias

- A favor: Añadir un método no toca las reglas de stock, cobro único ni conciliación.
- En contra: Con un solo método, la estrategia es una capa más que todavía no demuestra su valor.
- En contra: Un método nuevo toca tres sitios, no uno: es el precio de que el dominio no conozca al proveedor.
