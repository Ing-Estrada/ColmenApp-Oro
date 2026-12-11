# Política de seguridad

## Versiones con soporte

| Versión | Estado               |
| ------- | -------------------- |
| 0.x     | En desarrollo activo |

## Reporte de vulnerabilidades

No abra un _issue_ público para reportar una vulnerabilidad. Escriba a
`contacto@hjestrada.com` con el asunto `[SEGURIDAD] ColmenApp Oro` e incluya:

1. Descripción del hallazgo y componente afectado.
2. Pasos de reproducción.
3. Impacto estimado.
4. Versión o _commit_ evaluado.

Compromiso de respuesta: acuse de recibo en 72 horas hábiles y plan de
remediación en 10 días hábiles.

## Controles implementados

| Riesgo (OWASP Top 10, 2021)  | Control en este proyecto                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A01 Control de acceso roto   | RBAC por rol en guardas de NestJS; verificación de propiedad del recurso; registros no modificables            |
| A02 Fallas criptográficas    | Argon2id para contraseñas; TLS obligatorio en producción; secretos solo por variables de entorno               |
| A03 Inyección                | Prisma con consultas parametrizadas; validación de entrada con Zod en el borde de la API                       |
| A04 Diseño inseguro          | Registros append-only, idempotencia en sincronización y modelado de amenazas documentado                       |
| A05 Configuración insegura   | Helmet, CORS con lista explícita, Swagger deshabilitado en producción, contenedores sin privilegios            |
| A06 Componentes vulnerables  | `pnpm audit` y Dependabot en la integración continua                                                           |
| A07 Fallas de identificación | JWT de vida corta con rotación de _refresh token_; límite de intentos de autenticación                         |
| A08 Integridad de datos      | Triggers que impiden `UPDATE`/`DELETE` en tablas de registro; huella criptográfica en la auditoría             |
| A09 Fallas de registro       | Bitácora de auditoría con actor, acción, entidad y marca temporal; registros estructurados sin datos sensibles |
| A10 SSRF                     | La API no realiza peticiones a direcciones provistas por el usuario                                            |

## Alcance de datos personales

El cliente declaró que el sistema no almacena datos personales de terceros. Sí
almacena credenciales e identificación de los usuarios internos, por lo que el
tratamiento se limita al mínimo necesario según el principio de minimización de
la Ley 1581 de 2012. Consulte `docs/04-seguridad-y-privacidad.md`.
