# Plan de pruebas

## 1. Estrategia

| Nivel                        | Qué verifica                                                                                            | Herramienta                          | Dónde                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| **Unitaria**                 | Reglas de dominio y esquemas de validación                                                              | Vitest                               | `packages/shared/src/**/__pruebas__/`            |
| **Integración de datos**     | Restricciones e inmutabilidad en PostgreSQL                                                             | psql                                 | `apps/api/prisma/pruebas/integridad.sql`         |
| **Integración de API**       | Autorización, idempotencia, exportación                                                                 | Vitest + Supertest                   | `apps/api/src/**/*.prueba.ts`                    |
| **Arranque y configuración** | Rechazo de configuración insegura al iniciar                                                            | Ejecución de `dist/main.js`          | `src/configuracion/configuracion.ts`             |
| **Unitaria de interfaz**     | Tokens y contraste de los tres temas, componentes de campo, borradores, refresco de sesión              | Vitest + Testing Library (happy-dom) | `apps/pwa/src/**/__pruebas__/` (68 pruebas)      |
| **E2E**                      | El trabajo de campo completo en un teléfono emulado, en modo avión, contra la compilación de producción | Playwright                           | `apps/pwa/pruebas-e2e/campo.e2e.ts` (11 pruebas) |
| **Aceptación**               | Las situaciones de prueba del cliente                                                                   | Manual guiada                        | Este documento, sección 4                        |
| **Usabilidad**               | Operación con guantes en campo                                                                          | Observación en campo                 | Este documento, sección 5                        |

Las pruebas de integridad de base de datos ocupan un lugar poco habitual pero deliberado: la regla central del sistema —un registro no se modifica— reside en el motor de datos, y por tanto allí debe verificarse.

## 2. Matriz de trazabilidad

| Requisito                                    | Prueba                                                                                                                                                           | Estado                                                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| RF-01 diagnóstico                            | `registros.prueba.ts` · RF-01                                                                                                                                    | Implementada                                                                                                          |
| RF-02 cosecha                                | `registros.prueba.ts` · RF-02                                                                                                                                    | Implementada                                                                                                          |
| RF-03 sanidad                                | `registros.prueba.ts` · RF-03                                                                                                                                    | Implementada                                                                                                          |
| RF-04 búsqueda y filtros                     | `registros.controlador.prueba.ts`                                                                                                                                | Pendiente                                                                                                             |
| RF-05 informes                               | `reportes.servicio.prueba.ts`                                                                                                                                    | Pendiente                                                                                                             |
| RF-07 enmienda                               | `integridad.sql` · prueba 10; `enmiendas.prueba.ts` (14 pruebas: contrato, validación contra el tipo del original, aplicación en orden)                          | Implementada                                                                                                          |
| RF-08 exportación XLSX                       | `xlsx.servicio.prueba.ts` (10 pruebas)                                                                                                                           | Implementada                                                                                                          |
| RF-11 coordenadas                            | `registros.prueba.ts` · Geolocalización                                                                                                                          | Implementada                                                                                                          |
| RF-12 colmenas más productoras               | `productividad.consulta.prueba.ts` (2 pruebas, con correcciones aplicadas)                                                                                       | Implementada                                                                                                          |
| RF-14 apiarios, colmenas y carga desde Excel | `hoja-colmenas.prueba.ts` (8 pruebas); `importacion-colmenas.servicio.prueba.ts` (3 pruebas)                                                                     | Implementada                                                                                                          |
| RF-15 usuarios y contraseñas                 | `usuarios.servicio.prueba.ts` (2 pruebas)                                                                                                                        | Implementada                                                                                                          |
| RNF-01 guantes                               | `campo.e2e.ts` · objetivos táctiles de 56 px y zona del pulgar                                                                                                   | Implementada; con guantes reales, en la sección 5                                                                     |
| RNF-02 offline                               | `campo.e2e.ts` · inspección completa en modo avión, recuperación de un error y sincronización posterior                                                          | Implementada                                                                                                          |
| RNF-03 persistencia                          | `campo.e2e.ts` · cerrar y reabrir sin red; `borradores.prueba.ts` (6 pruebas)                                                                                    | Parcial: falta reinicio del dispositivo y batería                                                                     |
| RNF-10 legibilidad al sol                    | `tokens.prueba.ts` · texto ≥ 7:1 y bordes ≥ 3:1 en los tres temas                                                                                                | Implementada                                                                                                          |
| RNF-11 menos de 90 s por colmena             | Prueba de usabilidad en campo (sección 5)                                                                                                                        | Pendiente                                                                                                             |
| RNF-13 WCAG 2.1 AA                           | `tokens.prueba.ts`, `componentes.prueba.tsx`, `estado-envio.prueba.tsx`, `campo.e2e.ts` (texto al 200 %, movimiento reducido)                                    | Parcial: falta el recorrido por teclado y con TalkBack ([`14-verificacion-ux.md`](14-verificacion-ux.md), sección 10) |
| RNF-17 sin red desde la segunda apertura     | `campo.e2e.ts` · abrir y cambiar de pantalla sin red                                                                                                             | Implementada; la carga en 3G, pendiente                                                                               |
| RNF-04 autorización                          | `registros.prueba.ts` · RNF-04                                                                                                                                   | Implementada                                                                                                          |
| RNF-08 auditoría                             | `integridad.sql` · prueba 13                                                                                                                                     | Implementada                                                                                                          |
| RNF-15 inmutabilidad                         | `integridad.sql` · pruebas 1, 2, 3                                                                                                                               | Implementada                                                                                                          |
| RF-01 colmena marcada en campo               | `requerimientos.prueba.ts` (shared) · RF-01; `sincronizar-lote.integracion.prueba.ts` (8 pruebas contra PostgreSQL); `cola-sincronizacion.prueba.ts` (5 pruebas) | Implementada                                                                                                          |
| RF-01 acompañante de la visita               | `requerimientos.prueba.ts` (shared y PWA) · RF-01                                                                                                                | Implementada                                                                                                          |
| RF-04 filtros por cantidades                 | `requerimientos.prueba.ts` (shared) · RF-04; `filtros-panel.prueba.ts` (3 pruebas)                                                                               | Implementada                                                                                                          |
| RF-05 necesidades por apiario                | `necesidades.consulta.prueba.ts` (4 pruebas)                                                                                                                     | Implementada                                                                                                          |
| RF-07 ventana de corrección                  | `requerimientos.prueba.ts` (shared) · RF-07; `sincronizar-lote.integracion.prueba.ts`                                                                            | Implementada                                                                                                          |
| §7 autorización de datos (Ley 1581)          | `autenticacion.guarda.prueba.ts` (5 pruebas); `requerimientos.prueba.tsx` (PWA)                                                                                  | Implementada; el texto de la autorización espera revisión de la asociación                                            |

Convención: toda prueba nombra en su `describe` el identificador del requisito que verifica, de modo que la matriz sea comprobable con una búsqueda en el repositorio.

## 3. Pruebas de integridad de datos

Trece verificaciones ejecutadas contra PostgreSQL. Resultado de la última ejecución: **13 de 13 cumplidas**.

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/prisma/pruebas/integridad.sql
```

| N.º | Verifica                                                              |
| --- | --------------------------------------------------------------------- |
| 1   | Un registro de campo no admite `UPDATE`                               |
| 2   | Un registro de campo no admite `DELETE`                               |
| 3   | La columna recalculable `ubicacion_verosimil` sí admite actualización |
| 4   | Un `id_cliente` duplicado se rechaza (idempotencia)                   |
| 5   | Un diagnóstico incompleto se rechaza                                  |
| 6   | Una cosecha de miel sin tipo de miel se rechaza                       |
| 7   | Polen con tipo de miel se rechaza                                     |
| 8   | Un registro con campos de otro tipo se rechaza                        |
| 9   | Una coordenada fuera de rango se rechaza                              |
| 10  | Una enmienda se inserta pero no se modifica                           |
| 11  | Una colmena con historial no se puede borrar                          |
| 12  | Una tarea con doble ámbito se rechaza                                 |
| 13  | Un asiento de auditoría no se puede borrar                            |

El script corre dentro de una transacción que se revierte, por lo que puede ejecutarse contra cualquier entorno sin dejar residuo. Aun así, se recomienda no ejecutarlo en producción.

## 4. Pruebas de aceptación del cliente

Transcritas de la sección 13 del formulario y ampliadas. Se ejecutan con el cliente presente.

### CA-01 · Visita de diagnóstico inicial

**Situación.** El Apicultor Registrador realiza una visita de diagnóstico con otro apicultor y registra los datos básicos de las colmenas existentes.

**Procedimiento.**

1. Iniciar sesión como registrador en un celular Android.
2. Seleccionar el apiario y registrar el diagnóstico de 10 colmenas.
3. Como administrador, consultar el informe de datos básicos.
4. Exportar a XLSX.
5. Abrir el archivo en Excel y programar una acción sobre una colmena.

**Resultado esperado.** Las 10 colmenas aparecen en el informe con todos los campos; el XLSX abre sin advertencias, con encabezados en español y una hoja por tipo de registro; es posible programar la acción.

### CA-02 · Visitas de acción sobre colmenas registradas

**Situación.** El Apicultor Registrador realiza visitas de acción sobre colmenas ya registradas.

**Procedimiento.**

1. Registrar una cosecha de miel multifloral de 12,5 kg.
2. Registrar una aplicación de sanidad con dosis y motivo.
3. Como administrador, filtrar por tipo de registro y por rango de fechas.
4. Ordenar por cantidad cosechada.
5. Exportar a XLSX.

**Resultado esperado.** Los filtros devuelven exactamente los registros que corresponden; el ordenamiento numérico es correcto; el XLSX permite el mismo análisis.

### CA-03 · Operación sin conexión

**Procedimiento.**

1. Activar modo avión.
2. Registrar tres diagnósticos.
3. Verificar que cada uno muestre «Guardado en el dispositivo».
4. Cerrar por completo la aplicación.
5. Reabrirla, sin red: los tres registros deben seguir presentes.
6. Desactivar el modo avión y esperar.

**Resultado esperado.** Los tres registros pasan a «Sincronizado» sin intervención; en el servidor hay exactamente tres, no seis.

### CA-04 · Intento de modificación

**Procedimiento.** Desde cada rol, intentar modificar una observación de una visita anterior, incluyendo la invocación directa del endpoint con el token correspondiente.

**Resultado esperado.** La operación se rechaza en los dos roles. La interfaz ofrece la enmienda como única vía, el registro original permanece y el intento queda asentado en la bitácora.

### CA-05 · Registro con guantes

**Procedimiento.** Un apicultor con guantes de apicultura puestos registra un diagnóstico completo frente a una colmena abierta.

**Resultado esperado.** Completa el registro sin retirarse los guantes, en menos de 90 segundos. Al menos 2 de 3 participantes lo logran al primer intento.

### CA-06 · Consulta de auditoría

**Procedimiento.** El administrador consulta quién registró una observación determinada y cuándo.

**Resultado esperado.** La bitácora muestra actor, acción y marca temporal.

## 5. Pruebas de usabilidad en campo

Se ejecutan en un apiario real, en jornada real, con los tres usuarios previstos para la capacitación.

| Observación                  | Criterio de aceptación                            |
| ---------------------------- | ------------------------------------------------- |
| Toques erróneos por guante   | Menos de 1 por colmena registrada                 |
| Tiempo por colmena           | Mediana inferior a 90 segundos                    |
| Legibilidad bajo sol directo | Ningún participante requiere sombrear la pantalla |
| Necesidad de teclado         | Ningún campo obligatorio exige escritura          |
| Abandonos del flujo          | Ninguno por causa de la interfaz                  |

Esta prueba es la que valida el hallazgo central del levantamiento. Un sistema que apruebe todas las pruebas automatizadas y falle esta no resuelve el problema del cliente.

## 6. Verificación del arranque

Cuatro controles de `cargarConfiguracion()` fueron ejecutados contra el
artefacto compilado y rechazan el arranque como se espera:

| Condición                                        | Resultado                              |
| ------------------------------------------------ | -------------------------------------- |
| Faltan `DATABASE_URL` o los secretos JWT         | Rechaza y nombra cada variable ausente |
| Secretos con valor de ejemplo en producción      | Rechaza e indica cómo generarlos       |
| `JWT_ACCESS_SECRET` igual a `JWT_REFRESH_SECRET` | Rechaza y explica el riesgo            |
| `CORS_ALLOWED_ORIGINS` con comodín en producción | Rechaza                                |

Arrancar con una configuración incompleta produce fallos difusos en tiempo de
ejecución; fallar en el arranque los convierte en un error explícito cuando
alguien está mirando.

## 7. Pruebas de rendimiento

| Escenario                               | Umbral                        |
| --------------------------------------- | ----------------------------- |
| Carga inicial en red 3G simulada        | < 3 s (RNF-17)                |
| Segunda apertura desde memoria local    | < 1 s                         |
| Exportación XLSX de un año de registros | < 10 s (RNF-18)               |
| Informe bimensual con 200 colmenas      | < 2 s                         |
| 7 usuarios registrando simultáneamente  | Sin error, latencia p95 < 1 s |

Los datos sintéticos equivalen a dos años de operación con 200 colmenas (`pnpm --filter @colmenapp/api prisma:seed -- --volumen=proyeccion`).

**Fluidez de la interfaz.** La prueba de punta a punta mide la duración de cada cuadro durante un cambio de paso de la inspección, con la CPU emulada 4 veces más lenta, y exige un p95 por debajo de 34 ms. La medida queda anotada en el informe de Playwright. Resultados en [`14-verificacion-ux.md`](14-verificacion-ux.md), sección 6.

## 8. Cobertura exigida

| Ámbito                        | Mínimo                                                    |
| ----------------------------- | --------------------------------------------------------- |
| `packages/shared`             | 80 % de líneas, 75 % de ramas                             |
| Capa de dominio de la API     | 85 % de líneas                                            |
| Casos de uso de la aplicación | 75 % de líneas                                            |
| Controladores                 | Cubiertos por pruebas de integración, sin umbral de línea |

La cobertura es un indicador, no un objetivo: una prueba que no puede fallar no aporta cobertura real aunque la cuente.

## 9. Criterio de salida para la entrega

- Las seis pruebas de aceptación, aprobadas con el cliente presente.
- Las 13 pruebas de integridad, en verde.
- Integración continua en verde sobre `main`.
- Prueba de usabilidad en campo aprobada.
- Restauración de respaldo verificada al menos una vez.
- Sin vulnerabilidades de severidad alta o crítica en `pnpm audit`.
