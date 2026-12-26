# La web en Docker y todo el sistema con un comando

Estado: **aprobado** (2026-12-26)

## Objetivo y alcance

`docker compose up --build` levanta web, API y base de datos en local. Producción no cambia: la web sigue en S3 con
CloudFront y la API en Lambda como contenedor (ver `contenedores.md`).

## Punto de partida

- `docker-compose.yml` ya levanta DynamoDB Local, la siembra y la API.
- La API ya tiene `Dockerfile`; la web no.
- La web recibe la URL de la API y la llave pública al compilar (`web/vite.config.ts`).

## Invariantes

1. La imagen de la web no contiene llaves privadas, `.env` ni código fuente.
2. Ninguna llave queda escrita en un archivo versionado.
3. El despliegue a AWS no cambia.

## Diseño

- `web/Dockerfile`: compila con Node 24 y sirve los archivos con nginx sin privilegios; bases fijadas por huella,
  rutas desconocidas a `index.html` y sonda de salud.
- `docker-compose.yml`: servicio `web` en `http://localhost:5173`, el origen que la API ya admite.
- El CI de la web construye la imagen en cada PR y la analiza con Trivy.
- README: cómo levantarlo y por qué producción no usa un servidor propio.

## Opciones

| Servidor de la imagen | A favor                  | En contra                                   |
| --------------------- | ------------------------ | ------------------------------------------- |
| **nginx**             | Pequeño y conocido       | Un archivo de configuración                 |
| `vite preview`        | Sin configuración        | No está pensado para servir en un despliegue |

## Criterios de aceptación

- Con una copia limpia y las llaves de prueba en `.env`, se completa una compra en `http://localhost:5173`.
- La imagen arranca sin usuario `root` y Trivy no reporta fallos altos.
