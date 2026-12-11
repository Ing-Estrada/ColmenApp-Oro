# Especificación de requisitos de software (SRS)

**Proyecto:** ColmenApp Oro
**Cliente:** Asociación de Apicultores Botón de Oro — NIT 813013768-3
**Ubicación:** La Argentina, Huila, vereda Betania, Finca El Jardín
**Representante legal:** Luis Ángel Pérez Sáenz
**Decisor del proyecto:** Juan David Gómez
**Responsable técnico:** Hector Jaime Estrada Toledo
**Versión:** 1.0 · **Fecha:** 2026-12-01
**Fuente primaria:** Formulario de levantamiento de requerimientos diligenciado el 2026-12-01
**Marco de referencia:** ISO/IEC/IEEE 29148:2018; modelo de calidad ISO/IEC 25010:2011

---

## 1. Introducción

### 1.1 Propósito

Este documento especifica los requisitos del sistema ColmenApp Oro. Está dirigido al cliente, que lo usa para validar que el sistema resuelve su necesidad, y al equipo de desarrollo, que lo usa como base verificable de construcción y pruebas.

### 1.2 Alcance

ColmenApp Oro es un sistema de registro y trazabilidad de colmenas para uso interno de la asociación. Captura en campo las observaciones de cada visita al apiario, las conserva de forma inalterable y las entrega consolidadas al apicultor administrador para programar actividades y evaluar la productividad de cada colmena.

**Dentro del alcance:** registro de diagnóstico, cosecha y sanidad; autenticación por rol; consulta y filtrado; reportes bimensuales; exportación a XLSX; programación de actividades; operación sin conexión.

**Fuera del alcance (declarado por el cliente):** facturación electrónica DIAN, pagos en línea, integración con programa contable, portal para clientes finales, registro de datos personales de terceros, envío de notificaciones por WhatsApp.

### 1.3 Definiciones del dominio

| Término                | Significado                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Apiario**            | Conjunto de colmenas ubicadas en un mismo predio. La asociación mantiene entre 8 y 10 colmenas por apiario para no saturar la zona de pastoreo de las abejas. |
| **Colmena**            | Unidad productiva individual, rotulada físicamente con un código.                                                                                             |
| **Visita**             | Desplazamiento al apiario, realizado siempre por dos personas, con periodicidad aproximada de 20 días.                                                        |
| **Cámara de cría**     | Sección de la colmena donde la reina deposita los huevos; su estado indica la salud de la población.                                                          |
| **Postura**            | Patrón de oviposición de la reina; indicador central del diagnóstico.                                                                                         |
| **Temperamento**       | Nivel de agresividad defensiva de la colonia; determina el equipo de protección necesario.                                                                    |
| **Pan de abeja**       | Polen fermentado almacenado en los cuadros; reserva proteica de la colonia.                                                                                   |
| **Registro inmutable** | Asiento que, una vez creado, no se modifica ni se elimina.                                                                                                    |
| **Enmienda**           | Corrección de un registro mediante un asiento nuevo que referencia al original y conserva ambos.                                                              |

### 1.4 Referencias

Ver [`10-referencias.md`](10-referencias.md).

---

## 2. Descripción general

### 2.1 Situación actual

La asociación produce y comercializa miel de _Apis mellifera_, polen, propóleo y miel de abeja nativa _Melipona/Trigona_; además presta servicios de rescate de enjambres y polinización de cultivos.

El registro de las visitas se hace hoy en cuaderno y teléfono, complementado con fotos, videos y mensajes de WhatsApp. El cliente identifica tres consecuencias:

1. **Dificultad física de registro.** Anotar en la libreta obliga a quitarse los guantes frente a la colmena abierta, lo cual es riesgoso.
2. **Dependencia de la memoria.** En palabras del cliente, «la memoria no es confiable», y lo han comprobado incluso con apicultores experimentados.
3. **Desplazamientos innecesarios.** Sin el registro de «qué le hice» y «qué tocaba hacerle», se viaja al apiario solo a observar el estado.

### 2.2 Objetivos del cliente y su verificación

| N.º | Objetivo declarado                                      | Cómo se verificará                                                                                                            |
| --- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | Información sencilla y concisa del momento de la visita | Existen los registros de la visita y de ellos se deduce qué se necesita en materiales, cera, núcleos, vitaminas y replicación |
| 2   | Reducir la incertidumbre de la información              | Es posible establecer un cronograma de actividades y dirigir el esfuerzo al fortalecimiento de los apiarios                   |
| 3   | Trazabilidad y optimización del trabajo                 | La trazabilidad mejora la calidad del producto cosechado y evita desplazamientos de solo observación                          |

### 2.3 Actores

| Actor                       | Cantidad                      | Puede                                                                                       | No puede                                                                |
| --------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Apicultor Registrador**   | 1 (crecerá con la asociación) | Registrar observaciones de las colmenas del apiario que visita                              | Modificar las acciones y observaciones anotadas en una visita previa    |
| **Apicultor Administrador** | 1                             | Revisar las anotaciones del registrador, programar actividades, generar y exportar reportes | Modificar las acciones y observaciones registradas en una visita previa |

El rol de registrador suele recayer en el hijo del apicultor o en un acompañante con facilidad para manejar dispositivos móviles. El sistema es de uso exclusivamente interno; los clientes de la asociación no acceden.

### 2.4 Restricciones de entorno

| Factor                        | Valor declarado                                      | Implicación                                                     |
| ----------------------------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| Lugar de uso                  | Campo                                                | Interfaz operable de pie, con guantes y luz solar directa       |
| Conectividad                  | Buena, pero debe funcionar sin internet              | Arquitectura offline-first obligatoria                          |
| Dispositivos                  | Computador de escritorio o portátil, celular Android | PWA responsiva; no se requiere iOS                              |
| Usuarios simultáneos          | 7                                                    | Carga baja; no se justifica infraestructura distribuida         |
| Jornada                       | Días soleados, 07:00–12:00 y 14:00–16:30             | Ventana de mantenimiento nocturna y fines de semana             |
| Tolerancia a indisponibilidad | 1 semana                                             | Objetivo de disponibilidad moderado; sin alta disponibilidad    |
| Crecimiento a dos años        | Duplicar a unas 200 colmenas                         | Dimensionamiento holgado con una sola instancia                 |
| Accesibilidad                 | Sin usuarios con limitación declarada                | Se aplica WCAG 2.1 AA como buena práctica preventiva            |
| Idioma                        | Español                                              | Sistema monolingüe; sin infraestructura de internacionalización |
| Retención de datos            | 1 año                                                | Política de archivo y purga documentada                         |
| Respaldo                      | Semanal                                              | Tarea programada automática con verificación                    |

---

## 3. Requisitos funcionales

Prioridad según la escala del formulario: **Indispensable** (sin esto el sistema no sirve), **Importante** (se necesita, puede llegar en una segunda entrega), **Deseable** (sería bueno tenerlo).

Nota sobre la priorización: el cliente marcó los tres registros de campo como «Importante», «importante» y «deseable». Sin embargo, el registro de diagnóstico (RF-01) es condición necesaria para los dos restantes y para los tres informes de la sección 7 del formulario, y las dos situaciones de prueba de la sección 13 dependen de él. Se eleva por tanto a **Indispensable**, dejando constancia de la divergencia para su confirmación en la reunión de validación.

### 3.1 Registro en campo

| ID        | Requisito                                                                                                                                                                                                                                                 | Actor       | Prioridad     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------- |
| **RF-01** | Registrar la visita de diagnóstico de una colmena con fecha, identificación de la colmena, ubicación, estado de la cámara de cría, número de cuadros, postura, reservas de miel, temperamento, notas sobre elementos faltantes y responsable del registro | Registrador | Indispensable |
| **RF-02** | Registrar una cosecha sobre una colmena ya diagnosticada, indicando fecha, producto (miel, polen o propóleo), cantidad en kilogramos, tipo de miel cuando aplique y responsable                                                                           | Registrador | Indispensable |
| **RF-03** | Registrar una aplicación de sanidad o nutrición indicando fecha, producto aplicado, enfermedad o motivo, dosis con su unidad y responsable                                                                                                                | Registrador | Importante    |
| **RF-07** | Enmendar un registro propio mediante un asiento de corrección que conserve el original y exija un motivo                                                                                                                                                  | Registrador | Importante    |
| **RF-11** | Capturar automáticamente las coordenadas del dispositivo en EPSG:4326 al crear un registro, permitiendo continuar si el GPS no responde                                                                                                                   | Registrador | Importante    |

**Criterio transversal de RF-01 a RF-03:** ningún registro creado puede modificarse ni eliminarse por ningún rol. Esta restricción deriva directamente de la columna «¿Qué NO debe poder hacer?» de la tabla 3 del formulario, donde ambos roles tienen la misma prohibición.

### 3.2 Consulta, reportes y exportación

| ID        | Requisito                                                                                                                    | Actor         | Prioridad     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------- |
| **RF-04** | Buscar y filtrar registros por apiario, colmena, tipo de registro, rango de fechas y responsable                             | Ambos         | Indispensable |
| **RF-05** | Consultar el informe de datos básicos, de cosecha y de sanidad y nutrición, con periodicidad bimensual                       | Administrador | Indispensable |
| **RF-08** | Exportar a XLSX el resultado de cualquier consulta o informe, con una hoja por tipo de registro y encabezados en español     | Administrador | Indispensable |
| **RF-09** | Consultar la línea de tiempo completa de una colmena, que responda «qué le hice» y «qué tocaba hacerle»                      | Ambos         | Importante    |
| **RF-12** | Identificar las colmenas más productoras por producto, como insumo para seleccionar castas destinadas a cría de abejas reina | Administrador | Deseable      |

La exportación a XLSX no es una función accesoria: las dos situaciones de prueba de la sección 13 del formulario definen el éxito del sistema como la capacidad del administrador de **recibir los datos en formato xlsx**.

### 3.3 Programación de actividades

| ID        | Requisito                                                                                             | Actor         | Prioridad  |
| --------- | ----------------------------------------------------------------------------------------------------- | ------------- | ---------- |
| **RF-10** | Programar actividades sobre una colmena o un apiario con descripción, fecha objetivo y estado         | Administrador | Importante |
| **RF-13** | Consultar en campo las actividades pendientes del apiario que se está visitando, incluso sin conexión | Registrador   | Importante |

### 3.4 Acceso y administración

| ID        | Requisito                                                                                                               | Actor         | Prioridad     |
| --------- | ----------------------------------------------------------------------------------------------------------------------- | ------------- | ------------- |
| **RF-06** | Iniciar sesión con usuario y contraseña, y mantener la sesión activa durante una jornada de campo sin red               | Ambos         | Indispensable |
| **RF-14** | Administrar apiarios y colmenas, incluida la carga inicial de las colmenas de los dos apiarios hoy registrados en Excel | Administrador | Indispensable |
| **RF-15** | Administrar usuarios y restablecer contraseñas                                                                          | Administrador | Importante    |
| **RF-16** | Consultar la bitácora de auditoría para saber quién hizo cada registro y cuándo                                         | Administrador | Importante    |

---

## 4. Requisitos no funcionales

Clasificados según las características de calidad de ISO/IEC 25010:2011.

### 4.1 Usabilidad

| ID         | Requisito                                                                                                                                                                                                 | Verificación                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **RNF-01** | Todo registro de campo debe completarse con guantes de apicultura puestos: objetivos táctiles de al menos 56 × 56 px, campos de selección en lugar de escritura libre y ningún campo de texto obligatorio | Prueba de usabilidad con guantes en campo; al menos 2 de 3 usuarios completan un diagnóstico sin descalzarse los guantes |
| **RNF-10** | La interfaz debe ser legible bajo luz solar directa: contraste mínimo 4.5:1 en texto normal y 3:1 en elementos de interfaz                                                                                | Auditoría de contraste automatizada y validación en campo                                                                |
| **RNF-11** | Un diagnóstico completo debe registrarse en menos de 90 segundos por colmena, de modo que un apiario de 10 colmenas no extienda la visita más de 15 minutos                                               | Cronometraje en prueba de aceptación                                                                                     |
| **RNF-12** | Toda la interfaz, los mensajes de error y los informes exportados en español                                                                                                                              | Revisión de interfaz                                                                                                     |
| **RNF-13** | Cumplimiento de WCAG 2.1 nivel AA                                                                                                                                                                         | Auditoría automatizada y revisión manual de navegación por teclado                                                       |

### 4.2 Fiabilidad y tolerancia a fallos

| ID         | Requisito                                                                                                                                  | Verificación                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **RNF-02** | El sistema debe permitir crear registros sin conexión y sincronizarlos automáticamente al recuperarla, sin pérdida ni duplicación de datos | Prueba E2E con red deshabilitada; cierre y reapertura de la aplicación; reenvío del mismo lote tres veces |
| **RNF-03** | Un registro confirmado al usuario debe sobrevivir al cierre de la aplicación, al reinicio del dispositivo y a la pérdida de batería        | Prueba de persistencia local                                                                              |
| **RNF-09** | Respaldo completo semanal con verificación de restauración documentada                                                                     | Ejecución programada y prueba de restauración trimestral                                                  |
| **RNF-14** | Objetivo de disponibilidad del 97 % mensual en horario de jornada, acorde con la tolerancia de una semana declarada por el cliente         | Monitoreo de disponibilidad                                                                               |

### 4.3 Seguridad

| ID         | Requisito                                                                                                                          | Verificación                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **RNF-04** | Autorización verificada en el servidor para toda operación; la interfaz no es la única barrera                                     | Pruebas de integración que invocan endpoints con el rol incorrecto               |
| **RNF-05** | Contraseñas almacenadas con Argon2id; nunca en claro ni reversibles                                                                | Revisión de código y de esquema                                                  |
| **RNF-06** | Transporte cifrado con TLS 1.2 o superior en producción                                                                            | Verificación de configuración del servidor                                       |
| **RNF-07** | Límite de intentos de autenticación y de peticiones por cliente                                                                    | Prueba de límite de tasa                                                         |
| **RNF-08** | Toda creación, enmienda y exportación queda asentada con actor, acción, entidad y marca temporal; la bitácora es de solo inserción | Prueba de integridad en base de datos (`apps/api/prisma/pruebas/integridad.sql`) |
| **RNF-15** | La inmutabilidad de los registros se hace cumplir en el motor de base de datos y no solo en la aplicación                          | Prueba 1 y 2 de `integridad.sql`                                                 |

### 4.4 Eficiencia y capacidad

| ID         | Requisito                                                                                                                              | Verificación                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **RNF-16** | Soportar 7 usuarios simultáneos y 200 colmenas con registros de un año sin degradación perceptible                                     | Prueba de carga con datos sintéticos equivalentes a dos años |
| **RNF-17** | La aplicación debe cargar en menos de 3 segundos en una conexión 3G y funcionar desde la memoria local a partir de la segunda apertura | Medición con Lighthouse en red simulada                      |
| **RNF-18** | La exportación a XLSX de un año completo de registros debe completarse en menos de 10 segundos                                         | Prueba de rendimiento                                        |

### 4.5 Mantenibilidad y portabilidad

| ID         | Requisito                                                                                    | Verificación                                                                          |
| ---------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **RNF-19** | Las validaciones de dominio se declaran una sola vez y se comparten entre cliente y servidor | Revisión de arquitectura: `packages/shared`                                           |
| **RNF-20** | Despliegue reproducible mediante contenedores, sin pasos manuales no documentados            | Despliegue en entorno limpio siguiendo únicamente `docs/07-despliegue-y-operacion.md` |
| **RNF-21** | Instalable en Android y en escritorio como PWA, sin publicación en tiendas de aplicaciones   | Instalación verificada en ambos                                                       |

---

## 5. Modelo de información

El detalle está en [`03-modelo-de-datos.md`](03-modelo-de-datos.md). Resumen de volumetría declarada por el cliente:

| Entidad                 | Datos                                                                     | Volumen declarado | Volumen proyectado a 2 años                |
| ----------------------- | ------------------------------------------------------------------------- | ----------------- | ------------------------------------------ |
| Colmena                 | código, apiario, ubicación, estado                                        | 200               | 200–400                                    |
| Registro de diagnóstico | estado de cámara de cría, cuadros, postura, reservas, temperamento, notas | 200 por ciclo     | ~3 600 por año (200 colmenas × 18 visitas) |
| Registro de cosecha     | producto, cantidad, tipo de miel                                          | indefinido        | ~1 000 por año                             |
| Registro de sanidad     | producto aplicado, motivo, dosis                                          | indefinido        | ~800 por año                               |

El volumen total previsto a dos años se mantiene por debajo de 15 000 filas en la tabla principal, lo que confirma que la complejidad del sistema no está en el tamaño de los datos sino en las condiciones de captura.

### 5.1 Migración de información existente

El cliente declara tener información de dos apiarios en Excel. Se dispone de un procedimiento de carga inicial (RF-14) que importa ese archivo y deja constancia en la bitácora de auditoría del origen de cada fila.

---

## 6. Interfaces externas

| Interfaz                     | Estado        | Observación                                      |
| ---------------------------- | ------------- | ------------------------------------------------ |
| Excel / Google Sheets        | **Requerida** | Exportación XLSX (RF-08) y carga inicial (RF-14) |
| Facturación electrónica DIAN | No disponible | Marcada así por el cliente; fuera de alcance     |
| Pagos en línea               | No disponible | Fuera de alcance                                 |
| Programa contable            | No disponible | Fuera de alcance                                 |
| WhatsApp                     | No marcada    | Fuera de alcance en la v1.0                      |
| GPS del dispositivo          | Requerida     | Captura de coordenadas (RF-11)                   |

---

## 7. Datos personales y cumplimiento

El cliente marcó la sección 10 del formulario como **No aplica**: el sistema no almacena datos personales de terceros, datos financieros, de salud, de menores de edad ni información confidencial de negocio en el sentido de la sección.

Sin embargo, el sistema **sí** almacena datos de los usuarios internos: nombre completo, usuario, teléfono opcional y credenciales. Esos datos constituyen información personal en el sentido de la Ley Estatutaria 1581 de 2012, por lo que:

1. Se aplica el principio de minimización: solo se recoge lo necesario para autenticar y auditar.
2. Se entrega a la asociación un modelo de autorización de tratamiento y de política interna, dado que el cliente respondió «No sé» sobre la existencia de una política vigente.
3. El acceso a la bitácora se restringe al rol administrador.

El detalle está en [`04-seguridad-y-privacidad.md`](04-seguridad-y-privacidad.md).

---

## 8. Criterios de aceptación

Transcritos de la sección 13 del formulario y ampliados con los criterios derivados de los requisitos no funcionales. El plan de pruebas completo está en [`06-plan-de-pruebas.md`](06-plan-de-pruebas.md).

| N.º       | Situación                                                                                                                             | Resultado esperado                                                                                                                                                                      | Requisitos                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **CA-01** | El Apicultor Registrador realiza una visita de diagnóstico con otro apicultor y registra los datos básicos de las colmenas existentes | El Apicultor Administrador recibe los datos en formato XLSX y puede programar acciones para las colmenas registradas                                                                    | RF-01, RF-08, RF-10               |
| **CA-02** | El Apicultor Registrador realiza visitas de acción sobre colmenas ya registradas                                                      | El Apicultor Administrador recibe los datos en XLSX, dispone de una base de datos y puede filtrar información numérica de las colmenas para optimizar procesos y determinar actividades | RF-02, RF-03, RF-04, RF-05, RF-08 |
| **CA-03** | Se registra un diagnóstico sin conexión, se cierra la aplicación y se recupera la señal una hora después                              | El registro aparece en el servidor sin intervención del usuario y sin duplicarse                                                                                                        | RNF-02, RNF-03                    |
| **CA-04** | Cualquiera de los dos roles intenta modificar una observación de una visita anterior                                                  | La operación se rechaza y la única vía disponible es la enmienda, que conserva el registro original                                                                                     | RF-07, RNF-15                     |
| **CA-05** | Un apicultor registra un diagnóstico completo con guantes de apicultura puestos                                                       | El registro se completa sin retirar los guantes y en menos de 90 segundos                                                                                                               | RNF-01, RNF-11                    |
| **CA-06** | El administrador consulta quién registró una observación determinada y cuándo                                                         | La bitácora muestra actor, acción y marca temporal                                                                                                                                      | RF-16, RNF-08                     |

---

## 9. Supuestos, riesgos y asuntos abiertos

### 9.1 Supuestos

- La asociación dispone de al menos un dispositivo Android por pareja de apicultores en campo.
- Existe un logotipo de la asociación disponible para la identidad visual.
- La asociación cubrirá el costo del alojamiento, que hoy no tiene contratado.

### 9.2 Riesgos

| Riesgo                                                                                                | Impacto                                     | Probabilidad | Mitigación                                                                                            |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| Sin fecha límite ni presupuesto definidos (respuesta «NS» en la sección 12)                           | Alcance sin ancla de negociación            | Alta         | Entrega incremental: primero RF-01, RF-04 y RF-08, que satisfacen CA-01                               |
| El cliente declara que «no existe riesgo» en el proyecto                                              | Expectativas no calibradas                  | Media        | Validar el SRS en reunión y dejar por escrito el alcance acordado                                     |
| Sin soporte ni mantenimiento contratado tras la entrega                                               | Degradación por dependencias sin actualizar | Media        | Automatizar actualizaciones de seguridad y capacitar al administrador en el procedimiento de respaldo |
| La prohibición de modificar registros puede percibirse como rigidez al cometer un error de digitación | Rechazo del usuario                         | Media        | La enmienda (RF-07) resuelve el error sin romper la trazabilidad; explicarlo en la capacitación       |
| Un solo registrador concentra el conocimiento de uso                                                  | Interrupción si no está disponible          | Media        | Capacitación a las 3 personas previstas en la sección 12                                              |

### 9.3 Asuntos abiertos para la reunión de validación

1. **Fecha de entrega y presupuesto.** Sin definir; condicionan el alcance de la primera entrega.
2. **Elevación de RF-01 a Indispensable.** Confirmar la divergencia explicada en la sección 3.
3. **Alojamiento.** Definir si se contrata un servidor propio o un servicio administrado.
4. **Política de tratamiento de datos.** El cliente respondió «No sé»; se propone adoptar el modelo que se entrega.
5. **Identidad visual.** Recibir el logotipo en formato vectorial.
6. **Nivel de detalle de la ubicación.** Confirmar si la coordenada se registra por colmena o solo por apiario.
7. **Purga al año.** Confirmar si al cumplirse la retención de un año los datos se eliminan o se archivan en un histórico consultable.

---

## 10. Aprobación

|           | Cliente                                      | Responsable técnico         |
| --------- | -------------------------------------------- | --------------------------- |
| Nombre    | Luis Ángel Pérez Sáenz                       | Hector Jaime Estrada Toledo |
| Cargo     | Representante Legal, Asociación Botón de Oro | Arquitecto de software      |
| Documento | C.C. 4919098                                 |                             |
| Firma     |                                              |                             |
| Fecha     |                                              |                             |

La firma del cliente confirma que esta especificación refleja correctamente la necesidad planteada y sirve de base para la propuesta. Todo cambio posterior se acordará por escrito entre las partes.
