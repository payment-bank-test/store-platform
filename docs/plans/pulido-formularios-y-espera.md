# Formularios, marcas de tarjeta, municipios y pantallas de espera

Estado: **aprobado** (2026-12-26)

## Objetivo y alcance

Que los dos formularios guíen mientras se escribe, que la tarjeta muestre su logo, que ciudad y departamento se elijan de
una lista y que ninguna espera parezca un sistema detenido. Fuera: cambios de contrato o de la API.

## Punto de partida

- La fecha es un texto libre y el nombre no filtra caracteres (`web/src/features/checkout/CardForm.tsx`).
- Los errores solo salen al enviar: los formularios usan el modo por defecto (`CardForm.tsx`, `DeliveryForm.tsx`).
- La marca se escribe como texto (`CardForm.tsx`).
- Ciudad y departamento son texto libre (`DeliveryForm.tsx`).
- La espera es un título con tres puntos (`Result.tsx`); el envío no dice en qué va (`pay.ts`).
- El resultado aprobado puede pintar el stock anterior mientras llega el nuevo, y la entrega aparece después
  (`Result.tsx`). Visto en una captura; falta reproducirlo.

## Invariantes

1. Número y CVC siguen sin salir del formulario hacia Redux, almacenamiento o nuestra API.
2. Ningún mensaje de avance afirma algo que no haya pasado: cada etapa sale de una respuesta o de una petición enviada.
3. Sigue habiendo un solo cobro por compra; las animaciones no cambian cuándo se paga.
4. El autocompletado del navegador sigue funcionando.
5. Lo que se envía cumple las reglas de la API.

## Diseño

- **Fecha:** dos listas, mes y año (el actual y 15 más); un mes vencido no se acepta.
- **Filtros al escribir:** tarjeta y CVC solo dígitos; celular 10 dígitos como máximo; nombres solo letras, espacios,
  apóstrofo y guion; cada campo con su largo máximo.
- **Validación en vivo:** mientras está incompleto, una pista en gris («faltan 3 dígitos»); si está mal, mensaje en rojo;
  si está bien, una marca de correcto.
- **Logos:** Visa y Mastercard en SVG propio, en el campo, el resumen y el resultado.
- **Municipios:** un guion descarga la lista del DANE (datos.gov.co) y genera un archivo TypeScript que se carga solo con
  el formulario de entrega. Primero se elige el departamento y después la ciudad, ambos con buscador sin tildes; la ciudad
  solo ofrece las de ese departamento. Cada municipio pertenece a un solo departamento, pero 67 nombres se repiten (153
  municipios), por eso no se deduce el departamento desde el nombre. Si hay una sola ciudad (Bogotá), queda elegida.
- **Esperas:** animación propia en SVG y CSS (taza y bolsa de Ramal) y una lista de etapas: creando el pedido, enviando
  el pago, esperando al banco, preparando la entrega. Giro en los botones que consultan. Tras 10 segundos se explica por
  qué tarda. Se dibuja primero en Pencil.
- **Resultado:** el stock y la entrega se muestran cuando llegan; mientras, «actualizando…».
- **Portada:** abre en un café con unidades; se repone el stock de prueba.
- **Tarifa base:** una línea que la explica («cargo fijo por transacción»).

## Matriz de caminos

| Camino                             | Defensa                                                  |
| ---------------------------------- | -------------------------------------------------------- |
| Autocompletado de fecha            | Las listas declaran `cc-exp-month` y `cc-exp-year`       |
| Pegar texto con letras o espacios  | El mismo filtro que al escribir                          |
| Autocompletado de ciudad sin tilde | Se busca sin tildes ni mayúsculas; si no existe, se pide |
| Cambiar de departamento            | La ciudad elegida se borra                               |
| Datos guardados con ciudad libre   | Se muestran; al editar hay que elegir de la lista        |
| Recargar durante una etapa         | Se consulta la compra y se muestra la etapa real         |
| «Reducir movimiento» activado      | Animaciones quietas                                      |

## Opciones

| Municipios                  | A favor                                      | En contra                         |
| --------------------------- | -------------------------------------------- | --------------------------------- |
| **Lista del DANE incluida** | Oficial, sin fallos de red, sin abrir la CSP | Se actualiza a mano               |
| API abierta en cada visita  | Siempre al día                               | Otra dependencia que puede caerse |

| Animación     | A favor                             | En contra                                  |
| ------------- | ----------------------------------- | ------------------------------------------ |
| **SVG y CSS** | Ligera, con los colores de la marca | Hay que dibujarla                          |
| GIF           | Se puede tomar hecho                | Pesa, baja Lighthouse y no se puede pausar |

## Entregas (un PR cada una, prueba primero)

1. Formularios: fecha, filtros, validación en vivo y logos.
2. Municipios y departamento.
3. Esperas, etapas, resultado y portada.

Después sigue lo pendiente de ayer: Docker de la web, rendimiento, README, Postman y seguridad.

## Criterios de aceptación

- No se puede escribir una letra en tarjeta, CVC o celular, ni un número en un nombre (prueba).
- Cada campo dice su estado antes de pulsar el botón.
- Visa y Mastercard muestran su logo.
- Con respuestas lentas simuladas, cada etapa aparece y nunca hay más de un envío de pago.
- Cobertura mayor al 80 %; sin desbordes en 375×667.
