# API en Lambda como imagen de contenedor

Estado: **aprobado** (2026-12-25)

## Objetivo

La API corre en AWS desde una imagen Docker, y todo se levanta en local con `docker compose up`. No cambian las
direcciones, el contrato ni el código de la API. La web sigue en S3; su `Dockerfile` llega cuando se construya.

## Punto de partida

El CI empaqueta un solo archivo y lo sube como zip (`api/.github/workflows/ci.yml`, trabajo `deploy`;
`api/scripts/bundle.mts`). La función es de tipo zip (`infra/stack/api.tf`), y cambiar `package_type` obliga a borrarla y
crearla de nuevo.

## Invariantes

1. La API responde durante todo el cambio.
2. Lo desplegado es la imagen de un commit concreto de `main`; las etiquetas no se reescriben.
3. La imagen no contiene llaves, `.env`, código fuente ni dependencias de desarrollo.
4. La tarea de conciliación apunta siempre a una sola función.

## Diseño

- **Imagen:** dos etapas, bases fijadas por huella. La primera compila y empaqueta; la final es la base oficial de Lambda
  para Node 24 (arm64) con el único archivo empaquetado.
- **Registro:** ECR privado, etiquetas inmutables, escaneo al subir, se conservan 10 imágenes.
- **CI:** construye en un ejecutor arm64 en cada PR y solo publica y despliega en `main`. Trivy escanea la imagen.
  Sin atestaciones de `buildx` (`--provenance=false`): Lambda no admite ese formato.
- **Local:** `store-platform/docker-compose.yml` levanta la base, siembra el catálogo y arranca la API.

## Pasos

1. `api`: `Dockerfile`, `.dockerignore` y prueba de que la imagen responde la sonda con el emulador de Lambda.
2. `infra`: registro ECR y permiso de subida para el rol de despliegue.
3. Publicar la primera imagen.
4. `infra`: función nueva desde la imagen, junto a la actual; comprobarla invocándola.
5. `infra`: mover API Gateway, la tarea programada y las alarmas a la nueva. Comprobar y borrar la anterior.
6. `api`: el despliegue pasa a actualizar la imagen. `store-platform`: `docker-compose` y ADR.

## Opciones

| Cómo cambiar              | A favor                    | En contra                                    |
| ------------------------- | -------------------------- | -------------------------------------------- |
| **Función nueva al lado** | Sin corte; se puede volver | Un nombre nuevo y dos `apply`                |
| Reemplazar la actual      | Un solo `apply`            | La API queda caída hasta que haya una imagen |

## Riesgos

- Los parches de la imagen base ya no son automáticos: Dependabot la actualiza y cada despliegue la reconstruye.
- El arranque en frío puede ser algo mayor: se mide antes y después.
- Si la función nueva falla, la anterior sigue atendiendo hasta el paso 5.
