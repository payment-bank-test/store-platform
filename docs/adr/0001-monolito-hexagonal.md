# ADR-0001: Monolito modular hexagonal

Estado: aceptada (2026-12-23)

## Contexto

Cuatro recursos (productos, transacciones, clientes, entregas) y un solo flujo de compra. Se quiere probar las reglas sin base de datos ni red.

## Decisión

Un solo servicio NestJS con módulos `catalog`, `checkout`, `customers` y `deliveries`, cada uno en `domain`, `application` e `infrastructure`. Los casos de uso encadenan pasos con un tipo `Result` propio.

## Consecuencias

- A favor: Un despliegue, límites verificados por lint y dominio probado sin dobles de infraestructura.
- En contra: Los módulos escalan juntos. Si el pago necesitara aislarse, su módulo ya tiene los puertos para salir.
