# ADR-0007: Despliegue con GitHub Actions y OIDC

Estado: aceptada (2026-12-23)

## Contexto

La API y la web deben desplegarse de forma repetible y trazable, desde repos públicos.

## Decisión

Cada fusión a `main` despliega desde GitHub Actions, después de que pasen calidad y seguridad. El flujo asume por OIDC
un rol de AWS limitado a su repo, a la rama `main` y a su función o bucket. La infraestructura (Terraform) se aplica a
mano, tras revisar el plan. Alternativa descartada: un script desde un equipo, manual y ligado a claves personales.

## Consecuencias

- A favor: No hay claves de AWS guardadas en GitHub y cada despliegue queda asociado a un commit.
- En contra: Un rol más que mantener, y quien pueda fusionar a `main` puede desplegar.
