# F2: esqueleto desplegado

Estado: **aprobado** (2026-12-23) · Issues: `infra` #2 (y uno de despliegue en `api` y `web`)

## Objetivo

Una sola URL HTTPS que muestre la web y responda `GET /v1/health` desde Lambda, con despliegue automático al fusionar.
Fuera de alcance: tablas, pasarela, secretos y conciliación (llegan con su feature), y dominio propio.

## Contexto

La API ya sirve bajo `/v1` (`api/src/app.ts:4`) pero solo arranca como servidor (`api/src/main.ts:8`). `api` compila con
`tsc` (`api/package.json:10`) y `web` con Vite (`web/package.json:12`). El estado de Terraform tiene bucket
(`infra/bootstrap/main.tf:30`).

## Diseño

```
CloudFront (HTTPS y cabeceras)
  ├── /      → S3 privado (solo CloudFront lo lee)
  └── /v1/*  → API Gateway HTTP → Lambda (NestJS, Node 24)
GitHub Actions (main) ── OIDC, sin claves guardadas ──► rol de despliegue
```

- `infra/stack/`: estado remoto con bloqueo en S3. Terraform crea la función con un código de relleno y no gestiona las
  versiones siguientes.
- `api`: `src/lambda.ts` con adaptador de Express y `helmet` para sus propias cabeceras. Lambda desactiva
  `require(esm)` en Node 24 y Nest 12 es ESM: se compila con `tsc` (decoradores) y se empaqueta **todo**, Nest incluido, en
  un archivo, que se prueba en local con `node --no-experimental-require-module`.
- CloudFront en `/v1/*`: todos los métodos, sin caché y reenviando todas las cabeceras salvo `Host`. Etapa `$default`.
- La política de cabeceras es propia (incluye CSP); los orígenes de `connect-src` llegan por variable de Terraform.
- Mismo origen para web y API: no hace falta CORS.

## Invariantes

1. El bucket de la web no es accesible sin pasar por CloudFront.
2. Las respuestas de `/v1/*` no se cachean y los errores de la API nunca se convierten en la página.
3. Toda respuesta por CloudFront lleva HSTS, CSP, `nosniff` y protección contra marcos.
4. Solo la rama `main` de `api` y `web`, y solo con el CI en verde, puede desplegar su función o su bucket.
5. No hay claves de AWS en GitHub ni en los repos.
6. Los registros no guardan cuerpos ni cabeceras de autorización.
7. No se toca ningún recurso anterior de la cuenta.

## Matriz de caminos

| Camino                                | Riesgo                                          | Defensa                                                                                                                                                                               |
| ------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Errores 403/404                       | La página de error global taparía los de la API | No se usa. La web no tiene rutas: basta el objeto raíz (inv. 2)                                                                                                                       |
| API llamada por su URL directa        | Sin cabeceras de CloudFront                     | La API pone las suyas con `helmet` y tiene límite de peticiones; se acepta que la URL exista                                                                                          |
| PR desde un fork                      | Desplegar código ajeno                          | La confianza del rol fija `sub` y `aud` con igualdad exacta. Los repos nuevos usan identificadores en `sub` (`repo:org@id/repo@id:ref:…`)                                             |
| CI en rojo                            | Se despliega código roto                        | El despliegue depende de `quality` y `security`                                                                                                                                       |
| Proveedor OIDC ya creado en la cuenta | `apply` falla o toca lo anterior                | Comprobarlo antes; si existe, solo se lee (inv. 7)                                                                                                                                    |
| Dos fusiones seguidas                 | Queda la versión vieja                          | `concurrency` sin cancelar: los despliegues van en fila                                                                                                                               |
| Web subida a medias                   | `index.html` pide archivos que no están         | Subir primero los archivos con huella, después `index.html`, luego invalidar; no borrar los antiguos                                                                                  |
| Lambda que no arranca                 | API caída                                       | Esperar a que la función termine de actualizarse y comprobar que `/v1/health` devuelve el commit desplegado (la web, igual); si falla, el flujo queda en rojo y se revierte el commit |
| Abuso de la API                       | Coste                                           | Límite de peticiones en API Gateway y retención de registros de 14 días                                                                                                               |
| `apply` interrumpido                  | Estado bloqueado o a medias                     | Bloqueo en S3 y estado versionado; repetir `plan`                                                                                                                                     |

## Opciones de despliegue

|                                           | A favor                           | En contra                      |
| ----------------------------------------- | --------------------------------- | ------------------------------ |
| **GitHub Actions con OIDC** (recomendada) | Automático, trazable y sin claves | Un rol de IAM más              |
| Script desde tu equipo                    | Menos piezas                      | Manual y depende de tus claves |

Terraform se aplica siempre a mano, tras revisar el `plan`.

## Pasos

1. `api`: adaptador de Lambda y empaquetado, probado en local.
2. `infra/stack`: recursos y roles; `plan` para revisar; `apply` con permiso.
3. Flujos de despliegue en `api` y `web`, y prueba de humo.
4. Comprobar cada invariante contra la URL real:

| Inv. | Comprobación                                                                                                |
| ---- | ----------------------------------------------------------------------------------------------------------- |
| 1    | Pedir un objeto directamente al bucket da 403                                                               |
| 2    | Dos `GET /v1/health` seguidos no salen de caché; un `POST` a una ruta inexistente devuelve el 404 de la API |
| 3    | Las cuatro cabeceras presentes en `/` y en `/v1/health`                                                     |
| 4    | Una rama distinta de `main` no consigue asumir el rol                                                       |
| 5    | gitleaks sin hallazgos y ningún secreto de AWS en GitHub                                                    |
| 6    | Tras una petición con un token falso, no aparece en los registros                                           |
| 7    | El `plan` solo crea recursos                                                                                |

## Coste

Dentro de las capas gratuitas con este tráfico: céntimos al mes.
