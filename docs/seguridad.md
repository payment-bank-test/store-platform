# Seguridad

Revisión del 26/12/2026 (lectura de código y cabeceras, con OWASP como referencia): sin hallazgos críticos ni altos.

## Lo que protege la compra

- Cada compra tiene su clave, comparada en tiempo constante; un identificador ajeno responde igual que uno inexistente.
- Un solo cobro: escritura condicional, un solo envío y candado entre pestañas.
- Entrada validada de forma estricta; errores y alertas sin datos personales.
- El número y el CVC no llegan a la API.

## Riesgos aceptados

Es una tienda de demostración en un ambiente de pruebas. Con usuarios reales habría que resolverlos.

| Riesgo                                                                    | Qué haría falta                                                |
| ------------------------------------------------------------------------- | -------------------------------------------------------------- |
| El límite de peticiones es global, no por cliente                         | WAF con regla por IP delante de la API                         |
| Sin ese límite, alguien puede reservar o agotar el inventario             | El mismo WAF y, si no basta, un desafío antes de pagar         |
| Las compras sin pagar no caducan ni se borran                             | Caducidad del pago y TTL en las tablas                         |
| Los datos de entrega, incluso a medias, quedan en el navegador hasta 24 h | Un botón para borrarlos; es el precio de retomar tras recargar |
| La imagen local de la web no envía CSP (CloudFront sí)                    | Plantilla de nginx con los orígenes al arrancar                |
