# Plan F1: bases de los repos y contrato

Estado: **aprobado** (2026-12-23) · Issues: store-platform#2, contracts#1, api#1, web#1, infra#1

## Alcance

| Orden | Repo             | Entrega                                                                                                     |
| ----- | ---------------- | ----------------------------------------------------------------------------------------------------------- |
| 1     | `contracts`      | OpenAPI 3.0.3 de los endpoints del diseño, errores `problem+json` con catálogo, lint (Spectral), visor y CI |
| 2a    | `api`            | NestJS con TypeScript estricto, carpetas por módulo y capa, tipo `Result`, `GET /health`, Jest y CI         |
| 2b    | `web`            | React + Vite + Redux Toolkit, una pantalla vacía, Jest y CI                                                 |
| 2c    | `infra`          | Terraform del bucket de estado (**solo código**; aplicarlo se pide aparte)                                  |
| 3     | `store-platform` | Reglas de ingeniería y ADR (arquitectura, datos, idempotencia del pago, contrato primero)                   |

En todos: hooks (formato, lint, tipos, pruebas, secretos, mensaje de commit), CI y Dependabot.

Fuera de alcance: lógica de negocio, despliegue y la colección Postman (contracts#2 se hace con la API funcionando, para
poder probarla de verdad).

## Invariantes

1. El CI falla si la cobertura de `api` o `web` baja del 80 %.
2. `domain` no puede importar infraestructura ni librerías de entrada/salida: el lint falla (se comprueba provocándolo).
3. Ningún commit lleva secretos, líneas de coautoría ni términos vetados. La lista de términos vive **fuera del repo**
   (archivo local y secreto de CI), porque escribirla en el repo ya sería publicarla.
4. Cada repo se instala y prueba tras clonarlo, sin credenciales ni paquetes privados.
5. El contrato es la fuente: un cambio de la API empieza en `contracts`.

## Decisiones

| Decisión             | Elegido                                     | Descartado y motivo                                                |
| -------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| `Result` para ROP    | Propio, unas 30 líneas                      | `neverthrow`: otra dependencia; el propio se explica línea a línea |
| Gestor de paquetes   | pnpm                                        | npm: más lento; pnpm ya está instalado                             |
| Límites de capas     | ESLint `no-restricted-imports`              | Plugin de límites: más configuración para cuatro módulos           |
| Jest en `web`        | `@swc/jest`                                 | Vitest: la prueba exige Jest                                       |
| Entorno de ejecución | Node 24 (se verifica que Lambda lo ofrezca) | Node 22 si no está disponible                                      |

## Cómo se comprueba

CI en verde en cada PR; un import prohibido de prueba hace fallar el lint; un commit con coautoría es rechazado por el hook;
clon limpio con `pnpm install && pnpm test`; el contrato pasa el lint.

## Riesgos

- Jest con módulos ES y Vite suele dar problemas de configuración: se monta antes de escribir componentes.
- Cambiar el contrato después cuesta en tres repos: por eso su PR se revisa primero.
