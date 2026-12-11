# Estrategia offline y sincronización

Documento de referencia para RNF-02 y RNF-03.

## 1. El problema, en términos del cliente

> «¿Debe funcionar sin internet en algún momento?» → **sí**
> «¿Desde dónde se usará?» → **en el campo**

Y el costo de fallar, también en sus palabras: perder el registro significa volver a desplazarse al apiario, o peor, confiar en la memoria, que ya han comprobado que no es confiable.

Esto fija una regla que gobierna todo el diseño del cliente:

> **El apicultor nunca debe esperar a la red para saber que su registro quedó guardado.**

## 2. Modelo: la escritura local es autoritativa

La aplicación no es un cliente que llama a un servidor. Es una base de datos local que, cuando puede, replica hacia un servidor.

```
Captura ──► IndexedDB (Dexie) ──► «Guardado» al usuario
                   │
                   └──► Cola de salida ──► API ──► PostgreSQL
                            (cuando hay red)
```

Consecuencias de diseño:

- El formulario valida contra el esquema de `packages/shared` **antes** de escribir en IndexedDB. Un dato inválido nunca entra en la cola, porque un rechazo del servidor horas después, en la oficina, es inútil: el apicultor ya no está frente a la colmena.
- La interfaz muestra tres estados por registro: **guardado en el dispositivo**, **sincronizado** y **requiere revisión**. El primero ya es un compromiso cumplido.

## 3. Idempotencia: el mecanismo que permite reintentar sin miedo

Cada registro nace en el dispositivo con un UUID (`idCliente`) antes de existir en el servidor. Ese identificador tiene restricción de unicidad en la base de datos.

De ahí se sigue que el cliente puede reenviar el mismo lote cuantas veces quiera:

| Situación                        | Resultado                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Primer envío exitoso             | `ACEPTADO`                                                                        |
| Reenvío del mismo elemento       | `DUPLICADO` — el cliente lo retira de la cola con la misma confianza              |
| Respuesta perdida tras persistir | El reintento devuelve `DUPLICADO`; no hay duplicación                             |
| Elemento inválido en el servidor | `RECHAZADO` con motivo; pasa a bandeja de revisión, nunca se descarta en silencio |

`DUPLICADO` no es un error: es la confirmación de que el dato ya está a salvo. Tratarlo como error llevaría al cliente a reintentar indefinidamente.

La propiedad está verificada por la prueba 4 de `apps/api/prisma/pruebas/integridad.sql`.

## 4. Por qué no hay resolución de conflictos

Es la pregunta habitual en sistemas offline, y aquí la respuesta es que el problema no existe:

- Los registros son **inmutables**: nadie edita una fila que otro pudiera estar editando.
- Cada registro tiene un **identificador único de origen**: dos dispositivos nunca generan el mismo.
- Las enmiendas son **asientos nuevos**, no modificaciones.

El único conflicto posible es el reenvío, y la idempotencia lo absorbe. Esto elimina de raíz la clase de defecto más difícil de los sistemas offline: la fusión de versiones divergentes.

Es un beneficio arquitectónico que se obtuvo gratis de una restricción del cliente, y conviene no perderlo: cualquier requisito futuro que exija editar un registro reintroduce el problema completo.

## 5. Política de reintento

Espera exponencial con dispersión aleatoria, definida en `packages/shared/src/dominio/sincronizacion.ts`:

| Parámetro        | Valor | Razón                                                          |
| ---------------- | ----- | -------------------------------------------------------------- |
| Espera inicial   | 2 s   | Absorbe cortes momentáneos sin agotar batería                  |
| Factor           | 2     | Duplicación progresiva                                         |
| Espera máxima    | 5 min | Un apiario sin señal no debe generar actividad continua        |
| Intentos máximos | 8     | Cubre aproximadamente 10 minutos de red intermitente           |
| Dispersión       | ±30 % | Evita que los dispositivos de la jornada reintenten al unísono |

Agotados los intentos, el elemento permanece en la cola —no se descarta— y se reintenta en el siguiente evento de recuperación de red o apertura de la aplicación.

## 6. Disparadores de sincronización

1. Evento `online` del navegador.
2. Apertura o retorno al primer plano de la aplicación.
3. Temporizador cada 5 minutos mientras haya cola pendiente y conexión.
4. Acción manual: el administrador necesita poder forzar el envío antes de generar un informe.
5. Background Sync del navegador cuando está disponible, como refuerzo oportunista y no como mecanismo principal: su soporte es desigual y la sincronización no puede depender de él.

## 7. Descarga del catálogo

Para operar sin red, el dispositivo necesita apiarios, colmenas y tareas pendientes. La descarga es incremental: el cliente envía la marca temporal de su última sincronización y recibe solo lo cambiado.

Caducidad: si el catálogo local supera los 30 días sin actualizarse, la interfaz advierte que puede estar desactualizado, sin bloquear el registro. Bloquear sería peor que registrar contra un catálogo viejo.

## 8. Almacenamiento local y sus límites

| Aspecto                   | Decisión                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motor                     | IndexedDB mediante Dexie 4                                                                                                                                                   |
| Por qué no `localStorage` | Es sincrónico, limitado a unos 5 MB y solo almacena cadenas                                                                                                                  |
| Persistencia              | Se solicita `navigator.storage.persist()` para reducir el riesgo de desalojo del navegador                                                                                   |
| Datos sensibles           | No se almacena el hash de contraseña ni el token de refresco en IndexedDB                                                                                                    |
| Purga                     | Los registros sincronizados se conservan 90 días en el dispositivo para consulta de historial en campo, y luego se eliminan localmente; el servidor conserva el año completo |

## 9. Verificación

Las pruebas que respaldan esta estrategia están en el plan de pruebas, escenarios CA-03 y PE-04 a PE-08:

- Registro con red deshabilitada, cierre de la aplicación y recuperación de red.
- Reenvío del mismo lote tres veces consecutivas.
- Cola con 120 registros acumulados de tres jornadas.
- Pérdida de la respuesta del servidor después de persistir.
- Registro contra una colmena eliminada del catálogo entre la captura y el envío.
