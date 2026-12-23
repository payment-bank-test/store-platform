# ADR-0006: Todo el código es TypeScript

Estado: aceptada (2026-12-23)

## Contexto

La aplicación ya estaba en TypeScript, pero la configuración de las herramientas y algunos scripts estaban en
JavaScript, sin comprobación de tipos.

## Decisión

En todos los repos, el código, las pruebas, la configuración y los scripts son TypeScript. `scripts/check-typescript.sh`
forma parte de `pnpm check` y hace fallar el CI si se versiona un archivo JavaScript. Del contrato (`contracts`) se
generan tipos de TypeScript. Los scripts de shell de los escáneres y los hooks no son código de la aplicación y siguen en
shell.

## Consecuencias

- Una errata en la configuración se detecta al comprobar tipos: al convertirla aparecieron tipos sin declarar.
- Un solo lenguaje en todo el proyecto.
  − ESLint necesita `jiti` para leer su configuración.
  − Se fija TypeScript 6: las herramientas de pruebas y lint aún no admiten la 7.
  − La salida compilada (`dist/`) es JavaScript, como exige el entorno de ejecución; no se versiona.
