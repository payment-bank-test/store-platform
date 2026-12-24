# ADR-0009: Web, API y documentación en direcciones separadas

Estado: aceptada (2026-12-24)

## Contexto

Una sola distribución servía la web y la API. En un sistema en producción cada una tiene su dirección, sus cabeceras y
su ciclo de despliegue.

## Decisión

Tres distribuciones de CloudFront. La API da permiso CORS solo a la web y a la documentación, sin comodines ni cookies,
y envía una política de contenido que no permite cargar nada. Alternativas descartadas: un solo origen con rutas (sin
CORS, pero con cabeceras compartidas) y un dominio propio (coste sin beneficio para esta entrega).

## Consecuencias

- A favor: cada pieza tiene la política de contenido más estricta que admite y se despliega por separado.
- En contra: cada petición con cabeceras propias necesita un `OPTIONS` previo, que también invoca la Lambda.
- En contra: CORS solo lo aplican los navegadores; no sustituye al token de compra.
