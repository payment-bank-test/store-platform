# Reglas de ingeniería

Se cumplen por herramienta (hooks y CI), no por memoria. Las razones están en los [ADR](adr/).

## Arquitectura

- En `api`, cada módulo tiene `domain`, `application` e `infrastructure`. `domain` es puro y `application` define los
  puertos: ESLint rompe el build si importan capas externas, y una prueba comprueba que esa regla sigue activa.
- Los casos de uso devuelven `Result`; las excepciones quedan para lo inesperado.

## Código

- Todo en TypeScript, también la configuración y los scripts: el CI falla si se versiona un archivo JavaScript.

- TypeScript `strict` y sin `any`.
- Toda entrada externa se valida en el borde.
- Errores `application/problem+json` con un `code` del catálogo; nunca se expone el mensaje interno.
- El dinero son enteros en centavos.

## Contrato

- Primero [`contracts`](https://github.com/payment-bank-test/contracts), después la implementación.

## Pruebas

- Jest en `api` y `web`; el CI falla por debajo del 80 % de cobertura (líneas, ramas, funciones y sentencias).
- Las reglas de dinero, stock y concurrencia llevan su prueba antes que el código.

## Seguridad

- `gitleaks`, `osv-scanner`, `semgrep` y `trivy`, con imágenes fijadas por digest, en CI y con `pnpm security`.
- Ningún secreto en el repo: llaves y direcciones de la pasarela llegan por variables de entorno.
- Número de tarjeta y CVC no pasan por la API, los registros ni el almacenamiento del navegador.

## Git

- Un issue por feature y repo; rama `tipo/<issue>-<slug>`; Conventional Commits que citan el issue.
- `main` protegida: PR y CI en verde. Fusión por rebase, sin squash, para conservar el historial.
