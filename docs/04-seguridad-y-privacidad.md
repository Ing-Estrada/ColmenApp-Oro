# Seguridad y privacidad

## 1. Alcance de la información tratada

El cliente marcó la sección 10 del formulario como **No aplica**: el sistema no almacena datos personales de terceros, financieros, de salud ni de menores de edad.

Esa declaración es correcta respecto de los datos de negocio, pero el sistema **sí trata datos personales de los usuarios internos**:

| Dato                             | Finalidad                                                                                                                        | Base                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Nombre completo                  | Identificar al autor de cada registro (requisito explícito del cliente: «¿Necesita saber quién hizo cada cambio y cuándo?» → sí) | Necesario para la trazabilidad solicitada |
| Usuario y contraseña             | Autenticación                                                                                                                    | Necesario para el control de acceso       |
| Teléfono                         | Contacto operativo                                                                                                               | Opcional                                  |
| Dirección IP y agente de usuario | Auditoría de seguridad                                                                                                           | Conservación limitada a 1 año             |

No se recoge documento de identidad, dirección, correo personal ni fecha de nacimiento: no son necesarios para ninguna función del sistema. Esto es aplicación del **principio de minimización** del artículo 4 de la Ley Estatutaria 1581 de 2012.

El cliente respondió «No sé» a la pregunta sobre la existencia de una política de tratamiento de datos. Se entrega con el proyecto un modelo de política interna y de autorización de tratamiento para los usuarios del sistema.

## 2. Autenticación

| Control                       | Implementación                                                       | Justificación                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Almacenamiento de contraseñas | Argon2id, 19 MiB de memoria, 2 iteraciones, paralelismo 1            | Parámetros mínimos recomendados por OWASP; Argon2id resiste ataques por hardware especializado mejor que bcrypt     |
| Política de contraseña        | Mínimo 12 caracteres, sin reglas de composición obligatorias         | NIST SP 800-63B: la longitud aporta más entropía real que la complejidad forzada, que empuja a patrones predecibles |
| Token de acceso               | JWT de 15 minutos                                                    | Ventana corta de exposición si se filtra                                                                            |
| Token de refresco             | 7 días, almacenado solo como hash en el servidor, rotado en cada uso | Permite una jornada de campo sin reautenticar y detecta reutilización                                               |
| Invalidación masiva           | Columna `versionSesion` en el usuario                                | Al incrementarla se invalidan todos los tokens emitidos antes, sin lista de revocación                              |
| Límite de intentos            | 5 por minuto en el endpoint de autenticación                         | Mitiga fuerza bruta                                                                                                 |

**Decisión sobre la vida del token.** Quince minutos de token de acceso con siete días de refresco es la combinación que permite que un apicultor trabaje una jornada completa sin señal: el token de acceso caduca, pero el de refresco sigue válido y se renueva al recuperar conexión. Un token de acceso de larga vida sería más cómodo y menos seguro; un refresco corto obligaría a reautenticar en el campo, donde escribir una contraseña con guantes es exactamente lo que el sistema busca evitar.

## 3. Autorización

La matriz de permisos está en `packages/shared/src/dominio/autenticacion.ts` y se verifica **en el servidor** en cada petición (RNF-04). La interfaz oculta lo que el rol no puede hacer, pero ocultar no es autorizar.

Dos permisos están deliberadamente vacíos para todos los roles:

```typescript
'registro:modificar': [],
'registro:eliminar':  [],
```

No es una omisión pendiente de completar: es la regla de negocio de la tabla 3 del formulario expresada en código. Las pruebas de `packages/shared/src/dominio/__pruebas__/registros.prueba.ts` fallan si alguien concede uno de esos permisos.

## 4. Protección de la integridad de los registros

Ver [`03-modelo-de-datos.md`](03-modelo-de-datos.md) sección 3. El punto relevante para seguridad: la inmutabilidad reside en el motor de base de datos, de modo que sobrevive a un defecto de la aplicación, a un script ejecutado a mano y a una consola de administración. Un atacante con credenciales de aplicación no puede alterar el historial; solo podría insertar registros nuevos, lo que queda asentado en la bitácora.

## 5. Auditoría

`bitacora_auditoria` es de solo inserción y registra actor, acción, entidad, identificador, dirección IP, agente de usuario y marca temporal.

**No almacena el contenido del cambio**, sino la huella SHA-256 del payload. La razón: duplicar el dato en un segundo lugar amplía la superficie de exposición sin aportar nada que no se obtenga del registro original, que además es inmutable. La huella permite demostrar que el registro no fue alterado.

Acciones asentadas: inicio de sesión (exitoso y fallido), cierre de sesión, creación de registro, enmienda, exportación, cambio de contraseña e intento bloqueado de modificación.

El último merece atención: un intento de modificar un registro inmutable es una señal de seguridad y se asienta con la acción `INTENTO_MODIFICACION_BLOQUEADO`.

## 6. Controles de transporte y configuración

| Control               | Valor                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| TLS                   | 1.2 mínimo en producción; redirección forzosa desde HTTP                                                                                             |
| HSTS                  | `max-age=31536000; includeSubDomains`                                                                                                                |
| CORS                  | Lista explícita de orígenes; sin comodines en producción                                                                                             |
| Encabezados           | `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` vía Helmet |
| Documentación OpenAPI | Deshabilitada cuando `NODE_ENV=production`                                                                                                           |
| Contenedores          | Usuario sin privilegios (uid 1001), sistema de archivos de solo lectura, `no-new-privileges`                                                         |
| Secretos              | Exclusivamente por variables de entorno; `.env` excluido del control de versiones y verificado por Gitleaks en la integración continua               |

## 7. Almacenamiento en el dispositivo

El dispositivo de campo guarda registros pendientes de sincronizar y el catálogo de apiarios y colmenas en IndexedDB.

| Dato                            | ¿Se almacena localmente?                                                 |
| ------------------------------- | ------------------------------------------------------------------------ |
| Registros pendientes            | Sí; es el propósito del diseño offline                                   |
| Catálogo de apiarios y colmenas | Sí                                                                       |
| Token de acceso                 | En memoria durante la sesión                                             |
| Token de refresco               | En cookie `HttpOnly` cuando el despliegue lo permite; nunca en IndexedDB |
| Contraseña o su hash            | Nunca                                                                    |

Riesgo residual aceptado: un teléfono perdido con la sesión abierta expone los registros pendientes de ese dispositivo. Mitigación: cierre de sesión remoto mediante el incremento de `versionSesion` por parte del administrador, y purga local de los registros ya sincronizados a los 90 días.

## 8. Respaldo y recuperación

| Aspecto                                  | Valor                                                           |
| ---------------------------------------- | --------------------------------------------------------------- |
| Frecuencia                               | Semanal (declarada por el cliente)                              |
| Método                                   | `pg_dump` lógico comprimido                                     |
| Retención                                | 8 semanas                                                       |
| Objetivo de punto de recuperación (RPO)  | 7 días                                                          |
| Objetivo de tiempo de recuperación (RTO) | 8 horas, holgado frente a la tolerancia de una semana declarada |
| Verificación                             | Restauración de prueba trimestral, documentada                  |

Un respaldo no verificado no es un respaldo. El procedimiento de restauración está en [`07-despliegue-y-operacion.md`](07-despliegue-y-operacion.md).

## 9. Cobertura de OWASP Top 10

Ver [`../SECURITY.md`](../SECURITY.md) para la tabla de correspondencia riesgo-control.

## 10. Riesgos residuales declarados

| Riesgo                                   | Por qué se acepta                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Sin segundo factor de autenticación      | 2 usuarios internos, sistema no expuesto a internet público por diseño. Se revisará si crece el número de usuarios |
| Sin cifrado en reposo a nivel de columna | Los datos no son sensibles según la declaración del cliente; el cifrado del volumen del servidor es suficiente     |
| Sin soporte contratado tras la entrega   | Se mitiga con actualizaciones automáticas de seguridad vía Dependabot y capacitación del administrador             |
| Teléfono perdido con sesión abierta      | Mitigado parcialmente (sección 7); el riesgo restante se considera proporcional al valor de los datos              |
