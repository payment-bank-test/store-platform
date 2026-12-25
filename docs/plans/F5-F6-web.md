# F5 y F6: consultas pendientes y la web

Estado: **aprobado** (2026-12-25), revisado por un crítico independiente

## Objetivo y alcance

`GET /customers/{id}`, `GET /deliveries/{id}` y la SPA con los cinco pasos, con el diseño Ramal, desplegada. Incluye
detección y validación de tarjeta, imágenes AVIF, esqueletos y reintentos, accesibilidad, pruebas en varios navegadores
y puntajes de Observatory y Lighthouse. Fuera: carrito, cuentas, otros medios de pago, modo oscuro, tablero y límite por
IP (van después si sobra margen).

## Punto de partida

- La web es un esqueleto: un paso en Redux y un título (`web/src/app/App.tsx`, `features/checkout/checkoutSlice.ts`).
- La compra guarda el cliente **sin** su transacción (`api/src/checkout/infrastructure/dynamo-transaction.repository.ts`,
  `create`), y la Lambda no puede leer `customers` ni `deliveries` (`infra/stack/data.tf`).
- La política de seguridad de la web solo deja hablar con ella y con la API (`infra/stack/web.tf`,
  `connect_src` vacío). Las imágenes `/images/<origen>.avif` no existen.

## Invariantes

1. Número y CVC solo viven en el formulario: nunca en Redux (ni en sus acciones), almacenamiento, registros ni nuestra API.
2. Con un cobro enviado y sin resultado no se puede editar, borrar ni iniciar otra compra, en ninguna pestaña.
3. Lo que se cobra es lo que se mostró; si existe compra, se muestran sus importes.
4. «Aprobado» o «rechazado» solo se pinta con una respuesta actual de la API, nunca desde lo guardado.
5. Sin la clave de la compra no se lee su cliente ni su entrega.
6. La URL de la pasarela no está en ningún repositorio, registro de CI ni PR.
7. En 375×667, `scrollWidth` no supera 375.

## Diseño

- **Consultas:** el cliente pasa a guardar `transaction_id`. Sin cabecera, `401` antes de leer; inexistente, ajeno o sin ese
  dato, el mismo `404`. Correo y teléfono enmascarados; la dirección no se devuelve. La Lambda gana `GetItem`.
- **Librerías:** Tailwind CSS 4, Radix Dialog, React Hook Form con Zod (sin `eval`), RTK Query, transiciones solo CSS,
  fuentes propias.
- **Estado:** Redux. Un _middleware_ guarda en `localStorage`, con versión y fecha: paso, producto, datos de cliente y
  entrega, cada clave de idempotencia **con su cuerpo**, id y clave de la compra, marca y últimos 4. A las 24 h se
  descarta lo que no tenga un cobro pendiente; al llegar a un estado final se borran los datos personales.
- **Tarjeta:** se valida (Luhn, fecha, CVC, Visa/Mastercard) y se cambia por un token con `fetch` directo, fuera de Redux
  y RTK Query. El número se descarta; el token queda en memoria.
- **Aceptaciones:** el resumen muestra las dos casillas con sus documentos; sin ambas no se puede pagar.
- **Pagar**, dentro de un candado entre pestañas (`navigator.locks`) y releyendo lo guardado: 1) guarda clave y cuerpo y
  crea la compra (mismo cuerpo, misma clave); 2) comprueba el total; 3) pide tokens de aceptación nuevos; 4) guarda la
  clave de pago y envía. Las pestañas se sincronizan con el evento `storage`.
- **Esperar:** consulta cada 3 s, cada vez más espaciada tras 30 s. Un error de red (así llegan el `429` y los `5xx` de
  la pasarela de la API) es «no se sabe», nunca «falló».
- **Configuración:** URL y llave pública llegan de _secretos_ de GitHub; solo el despliegue las exige, para que CI,
  Dependabot y quien evalúa compilen sin ellas. La política de seguridad toma solo el **origen** desde Parameter Store.
  El sitio publicado sí contiene ambos: el navegador los necesita.
- **Imágenes:** un script las convierte a AVIF y WebP en dos tamaños, con dimensiones fijas y carga diferida.
- **Local:** `Dockerfile` con nginx y servicio `web` en `docker compose`.

## Recarga: qué se retoma

| Lo guardado                      | Al volver                                                               |
| -------------------------------- | ----------------------------------------------------------------------- |
| Sin compra, en datos o resumen   | Mismo paso; si falta la tarjeta, se pide otra vez                       |
| Clave de creación, sin respuesta | Repite con la misma clave y cuerpo; si los datos cambian, clave nueva   |
| Compra sin cobro enviado         | Pide la tarjeta; muestra los importes de la compra                      |
| Clave de pago, sin respuesta     | Consulta. Aunque diga «sin enviar», se reintenta con **la misma** clave |
| Cobro enviado, pendiente         | Pantalla de espera; no se puede salir a comprar otra                    |
| Resultado ya visto               | Se vuelve a consultar; al ir al producto se borra y refresca el stock   |
| `404` o dato ilegible            | Se borra y empieza en el producto                                       |

## Matriz de caminos

| Camino                               | Defensa                                                            |
| ------------------------------------ | ------------------------------------------------------------------ |
| Doble toque en pagar                 | Botón bloqueado, candado y misma clave                             |
| Dos pestañas                         | Candado, relectura y evento `storage` (inv. 2)                     |
| Falla la tokenización                | Mensaje en el formulario; no se crea nada                          |
| Falla crear (red o 5xx)              | Reintentar con la misma clave y cuerpo                             |
| Sin unidades, al crear o al pagar    | Aviso, se borra la compra y vuelve al producto con el stock al día |
| Falla pagar, sin respuesta           | Consultar antes de ofrecer otra cosa; nunca otra clave             |
| `PAYMENT_ALREADY_STARTED` o en curso | Consultar; no se muestra fallo                                     |
| Datos cambian tras crear, sin pagar  | Clave nueva y compra nueva                                         |
| Cambian con un cobro enviado         | No se permite                                                      |
| `localStorage` lleno o bloqueado     | Funciona en memoria; se avisa de no recargar                       |

## Cómo falla en producción

1. La política de seguridad bloquea la pasarela y nadie puede tokenizar: se comprueba en el sitio desplegado.
2. Se publica una web compilada sin URL o llave: el trabajo de despliegue falla si faltan.
3. Un estado guardado de una versión anterior rompe la carga: se guarda con versión y se descarta si no coincide.

## Opciones

| Cuándo tokenizar            | A favor                          | En contra                    |
| --------------------------- | -------------------------------- | ---------------------------- |
| **Al enviar el formulario** | El número desaparece enseguida   | Al recargar se pide otra vez |
| Al pulsar pagar             | Un paso menos si la persona duda | El número sigue en memoria   |

## Entregas, en orden (un PR cada una, prueba primero)

1. F5: consultas (`api`, `infra`).
2. Base: tema, estado persistente y cliente de la API.
3. Producto, modal de tarjeta y entrega.
4. Resumen, pago, resultado y recuperación.
5. Imágenes, política de seguridad y despliegue.
6. Playwright (Chromium, Firefox, WebKit en 375 y 1440), Docker y puntajes.

## Criterios de aceptación

- En el sitio desplegado, compra aprobada y rechazada de principio a fin, recargando en cada paso.
- Con recargas y dos pestañas, todos los envíos de pago de una compra llevan la misma clave y la pasarela falsa recibe un
  solo cobro.
- Ni el almacenamiento ni las acciones o el estado de Redux contienen número o CVC (prueba).
- Cobertura mayor al 80 % en `web`; sin desbordes en 375×667.
- Lighthouse móvil: rendimiento y accesibilidad de 90 o más. Observatory: B+ o más.
