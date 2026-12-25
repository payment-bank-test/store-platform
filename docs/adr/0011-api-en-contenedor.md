# ADR-0011: La API en Lambda como imagen de contenedor

Estado: aceptada (2026-12-25). Ajusta el empaquetado de [ADR-0002](0002-lambda-dynamodb.md).

## Contexto

El código en el servidor debe ir en un contenedor. La carga es baja e irregular.

## Decisión

Imagen en etapas sobre la base oficial de Lambda (arm64), publicada en ECR con el commit como etiqueta inmutable. Para
local, otra etapa sirve HTTP y `docker compose` la levanta con la base.

## Alternativas descartadas

- **Servidor propio con Dokploy:** un solo punto de fallo, parches a mano y coste fijo.
- **ECS Fargate:** contenedores gestionados, pero con coste fijo que esta carga no justifica.

## Consecuencias

- A favor: Lo desplegado es una imagen identificable por commit, y sigue sin haber servidores que mantener.
- En contra: Los parches de la base llegan al actualizar la imagen, no solos.
- En contra: El arranque en frío subió (de 0,4–0,7 s a 1,1–2,0 s, con pocas medidas).
