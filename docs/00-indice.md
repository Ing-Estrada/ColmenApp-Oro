# Documentación de ColmenApp Oro

| Documento                                                                             | Para quién                  | Qué responde                                                               |
| ------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| [01 · Especificación de requisitos (SRS)](01-especificacion-requisitos-srs.md)        | Cliente y equipo            | Qué debe hacer el sistema y cómo se verificará                             |
| [02 · Arquitectura](02-arquitectura.md)                                               | Equipo técnico              | Cómo está organizado el sistema y por qué                                  |
| [03 · Modelo de datos](03-modelo-de-datos.md)                                         | Equipo técnico              | Qué se almacena y con qué garantías                                        |
| [04 · Seguridad y privacidad](04-seguridad-y-privacidad.md)                           | Equipo y cliente            | Cómo se protege la información                                             |
| [05 · Estrategia offline y sincronización](05-estrategia-offline-y-sincronizacion.md) | Equipo técnico              | Cómo funciona el sistema sin internet                                      |
| [06 · Plan de pruebas](06-plan-de-pruebas.md)                                         | Equipo y cliente            | Cómo se demuestra que el sistema quedó bien                                |
| [07 · Despliegue y operación](07-despliegue-y-operacion.md)                           | Quien administre el sistema | Cómo se instala, respalda y restaura                                       |
| [08 · Guía de estilo de interfaz](08-guia-de-estilo-ui.md)                            | Equipo de interfaz          | Cómo se ve y se comporta la interfaz de campo                              |
| [09 · Hoja de ruta](09-hoja-de-ruta.md)                                               | Cliente y equipo            | Qué se entrega y en qué orden                                              |
| [10 · Referencias](10-referencias.md)                                                 | Todos                       | Fuentes consultadas, en formato APA 7                                      |
| [11 · Auditoría UX](11-auditoria-ux.md)                                               | Equipo de interfaz          | Qué fallaba en la interfaz de campo, con qué gravedad y cómo se resolvió   |
| [12 · Mapa de navegación](12-mapa-de-navegacion.md)                                   | Equipo de interfaz          | Qué pantallas hay, cómo se llega a cada una y qué hace «volver»            |
| [13 · Patrones de interfaz](13-patrones-de-interfaz.md)                               | Equipo de interfaz          | Cómo se arma una pantalla de campo y qué reglas no se rompen               |
| [14 · Verificación UX](14-verificacion-ux.md)                                         | Equipo y cliente            | Qué se midió de la interfaz, con qué resultado y qué falta probar en campo |
| [ADR](adr/)                                                                           | Equipo técnico              | Decisiones de arquitectura y sus alternativas descartadas                  |

## Orden de lectura sugerido

**Si es la primera vez que ve el proyecto:** 01 → 02 → 09.
**Si va a programar:** 02 → 03 → 05 → los ADR.
**Si va a administrar el sistema:** 07 → 04.
**Si va a validar la entrega:** 01 (sección 8) → 06 → 14.
**Si va a trabajar en la interfaz:** 08 → 13 → 12, y 11 para entender el porqué.
