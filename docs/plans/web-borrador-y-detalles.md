# Plan web: borrador de entrega y detalles de uso

Estado: aprobado (2026-12-27)

## Problema

- Lo escrito en la entrega se pierde al recargar: solo llega a Redux al enviar (`DeliveryForm.tsx`, `buyerEntered`).
- En el móvil no se ve el total antes de escribir la tarjeta (`ProductPage.tsx`: el desglose es `hidden lg:block`).
- Al cerrar el modal el foco no vuelve al botón (`CheckoutDialog.tsx` no usa `Dialog.Trigger`).
- Las imágenes se suben con `no-cache` (`.github/workflows/ci.yml`).

## Invariantes

1. Un borrador incompleto **nunca** cuenta como comprador: no lleva al resumen ni se cobra con él.
2. Con un cobro enviado o resuelto no queda ningún dato personal en el navegador, borrador incluido.
3. El borrador caduca con el resto de lo guardado (24 h).
4. En un iPhone SE todo sigue cabiendo como hoy, sin desplazamiento horizontal.
5. La página (`index.html`) sigue sin caché.

## Diseño

- **Borrador:** campo nuevo `draft` en el estado, aparte de `buyer`. Se actualiza al cambiar el formulario y se guarda con
  los demás datos personales. `buyer` sigue significando «validado». El formulario arranca con `draft ?? buyer`.
- Solo se escribe cuando la persona cambia algo, nunca al abrir el formulario.
- Al guardar un borrador se cambia **solo** ese campo de lo ya almacenado, sin reescribir el resto; no se escribe si no hay
  nada guardado, hay un cobro enviado o ya hay resultado. Así una pestaña no pisa el cobro de otra.
- Con un borrador pendiente, tras la tarjeta se va a la entrega y no al resumen: no se cobra con la dirección anterior.
- Si al recargar el departamento quedó a medio escribir, elegir uno borra la ciudad (hay 67 nombres repetidos).
- Se borra al enviar la entrega, al pagar, al terminar, al agotarse el producto y al cerrar la compra.
- **Total en móvil:** una línea bajo el precio: «Total con tarifa y envío: $ …» (`lg:hidden`).
- **Foco:** `onCloseAutoFocus` devuelve el foco al botón de pagar, solo si el botón existe (al pasar al resumen no).
- **Caché:** las imágenes, con `public,max-age=86400` (sus nombres no llevan huella); igual en `nginx.conf`.

## Caminos a cuidar

| Camino                                                  | Defensa                                         |
| ------------------------------------------------------- | ----------------------------------------------- |
| Recargar con la entrega a medias                        | abre la entrega, ya rellena                     |
| Editar una entrega ya validada, cerrar y volver a pagar | pasa por la entrega, con el borrador            |
| Escribir con un envío en curso o cobro enviado          | el reducer lo ignora                            |
| Dos pestañas con la entrega abierta                     | gana la última que escribe; nunca toca el cobro |
| Sin almacenamiento                                      | queda en memoria                                |

## Descartado

- **Guardar el borrador en `buyer`:** con medio formulario, `cardEntered` saltaría al resumen.

## Coste

Hay datos personales en el navegador antes de enviar el formulario, hasta 24 h. Se anota en `docs/seguridad.md`.

## Pasos

Pruebas en rojo (Jest para el borrador, las dos pestañas y los invariantes 1 y 2; Playwright para recarga, foco al cerrar y al enviar,
y ajuste en 375×667),
cambios, `pnpm check`, `pnpm e2e`, PR, despliegue y comprobación de cabeceras.
