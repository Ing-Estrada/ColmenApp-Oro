# Registros de decisión de arquitectura (ADR)

Un ADR documenta una decisión arquitectónica, su contexto, las alternativas consideradas y sus consecuencias. Sirve para que quien lea el código en seis meses entienda por qué está como está, y para que un cambio futuro se tome con la información que se tuvo al decidir.

| ADR                                       | Decisión                                          | Estado   |
| ----------------------------------------- | ------------------------------------------------- | -------- |
| [0001](ADR-0001-monolito-modular.md)      | Monolito modular en lugar de microservicios       | Aceptada |
| [0002](ADR-0002-pwa-offline-first.md)     | PWA offline-first en lugar de aplicación nativa   | Aceptada |
| [0003](ADR-0003-registros-inmutables.md)  | Registros inmutables con enmienda, en tabla única | Aceptada |
| [0004](ADR-0004-postgresql-prisma.md)     | PostgreSQL con Prisma, sin PostGIS                | Aceptada |
| [0005](ADR-0005-contratos-compartidos.md) | Contratos de validación compartidos con Zod       | Aceptada |

Formato: contexto, decisión, alternativas consideradas, consecuencias y condiciones de revisión.
