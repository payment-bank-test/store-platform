# ADR-0004: Contrato primero

Estado: aceptada (2026-12-23)

## Contexto

API y web se construyen a la vez y quien integre necesita una referencia única.

## Decisión

El OpenAPI del repo `contracts` se escribe y revisa antes que el código; de él salen la documentación, los tipos y el mock.

## Consecuencias

- A favor: La web avanza contra el mock y los errores están definidos desde el inicio.
- En contra: Cada cambio de API exige dos PR, y la conformidad de la implementación debe comprobarse en CI.

Ver también [ADR-0006](0006-todo-en-typescript.md): los tipos generados del contrato y todo el código son TypeScript.
