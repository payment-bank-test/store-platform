# Web, API y documentación en direcciones separadas

Estado: **aprobado y aplicado** (2026-12-24)

## Objetivo

Tres direcciones HTTPS de CloudFront (web, API y documentación), con CORS de lista cerrada entre ellas. Fuera de
alcance: dominio propio.

## Contexto

Hoy una sola distribución sirve la web y, en `/v1/*`, la API (`infra/stack/web.tf`). La API no responde CORS
(`api/src/app.ts`). El visor de la documentación se genera (`contracts/scripts/build-docs.ts`) pero no se publica. La web
todavía no llama a la API.

## Diseño

```text
web    (CloudFront) → S3 web
api    (CloudFront) → API Gateway → Lambda        ← CORS: solo web y docs
docs   (CloudFront) → S3 docs                     ← se publica desde `contracts`
```

- CORS en la API (`ALLOWED_ORIGINS`, escrito por Terraform): métodos `GET` y `POST`; cabeceras `Content-Type`,
  `Idempotency-Key` y `X-Transaction-Token`; expone `X-App-Version`; sin cookies.
- Cabeceras por distribución: la API con `default-src 'none'`; la web con `connect-src` hacia la API; la documentación
  con lo mínimo que necesite el visor.
- El contrato declara la URL pública en `servers`, para probar las rutas desde la documentación.

## Invariantes

1. Ningún origen fuera de la lista recibe permiso CORS; nunca `*`.
2. La API sigue funcionando sin `Origin` (curl, Postman, pruebas de humo).
3. Las tres direcciones envían HSTS, CSP, `nosniff` y protección contra marcos.
4. Los dos buckets solo se leen a través de CloudFront.
5. El rol de `contracts` solo escribe en el bucket de documentación, y solo desde `main`.

## Matriz de caminos

| Camino                         | Riesgo                            | Defensa                                                           |
| ------------------------------ | --------------------------------- | ----------------------------------------------------------------- |
| Origen desconocido o `null`    | Lee respuestas (inv. 1)           | Comparación exacta con la lista; prueba con ambos casos           |
| Preflight `OPTIONS`            | El pago desde la web falla        | CloudFront permite `OPTIONS` y reenvía `Origin`; prueba real      |
| Variable ausente o mal escrita | Todo bloqueado o abierto          | La API no arranca si falta o no es una lista de orígenes `https`  |
| Respuesta de error             | Sin CORS, la web no lee el `code` | CORS se aplica antes del filtro de errores; prueba con 404        |
| URL directa de API Gateway     | Se salta CloudFront               | CORS y cabeceras los pone también la API; límite de peticiones    |
| Cliente que no es navegador    | CORS no lo detiene                | No es un control de acceso: lo sensible exige el token de compra  |
| Visor con recursos externos    | La CSP lo rompe                   | Probar en la URL real; sin fuentes ni scripts de terceros         |
| Cambio a medias                | `/v1` deja de responder           | Primero la distribución nueva; la ruta antigua se retira al final |

## Opciones

| CORS en…                 | A favor                             | En contra                       |
| ------------------------ | ----------------------------------- | ------------------------------- |
| **La API** (recomendada) | Se prueba con Jest y sirve en local | El preflight invoca la Lambda   |
| Política de CloudFront   | No toca código                      | No se prueba ni existe en local |

## Pasos

1. `api`: CORS, con la prueba primero.
2. `infra`: distribuciones de API y documentación, rol de `contracts`; `plan`, permiso y `apply`.
3. `contracts`: `servers` y despliegue del visor. `api`: la prueba de humo usa la URL nueva.
4. `infra`: retirar `/v1/*` de la distribución web.
5. Comprobar cada invariante contra las tres direcciones y registrar el ADR-0009.
