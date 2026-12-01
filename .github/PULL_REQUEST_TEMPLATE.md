## Descripción

<!-- Qué cambia y por qué. Una o dos frases. -->

## Requisitos atendidos

<!-- Identificadores del SRS, por ejemplo: RF-02, RNF-03 -->

- 

## Tipo de cambio

- [ ] Nueva funcionalidad
- [ ] Corrección de defecto
- [ ] Refactorización sin cambio de comportamiento
- [ ] Documentación
- [ ] Infraestructura o integración continua

## Verificación

- [ ] `pnpm lint` sin hallazgos
- [ ] `pnpm typecheck` sin errores
- [ ] `pnpm test` en verde
- [ ] Probado en modo sin conexión (si afecta la PWA)
- [ ] Probado en pantalla de 360 px de ancho (si afecta la interfaz)

## Seguridad

- [ ] No se introducen secretos ni credenciales
- [ ] Las entradas nuevas se validan con esquemas de `packages/shared`
- [ ] Los permisos por rol se verifican en el servidor, no solo en la interfaz

## Notas para el revisor

<!-- Puntos de atención, decisiones discutibles, deuda asumida -->
