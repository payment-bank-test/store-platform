# ADR-0005: Token por compra en lugar de cuentas

Estado: aceptada (2026-12-23)

## Contexto

No hay inicio de sesión, pero una transacción expone datos del comprador (OWASP API1).

## Decisión

Al crearla, la API entrega un token: HMAC del identificador con un secreto del servidor. Se exige para consultar, pagar y ver cliente y entrega. La clave de idempotencia es un UUID v4 secreto.

## Consecuencias

- A favor: No se guardan tokens ni sesiones.
- En contra: Un token no se puede revocar por separado, y quien lo robe del navegador accede a esa compra.
