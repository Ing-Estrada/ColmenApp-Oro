# Hoja de ruta

El cliente no fijó fecha de entrega ni presupuesto (respondió «NS» en la sección 12 del formulario). En ausencia de esas anclas, el proyecto se organiza en entregas que aportan valor por sí mismas, de modo que el alcance pueda ajustarse en cualquier punto sin dejar el sistema a medias.

## Entrega 1 · Registro y exportación

**Objetivo:** satisfacer la primera situación de prueba del cliente (CA-01).

| Requisito              | Descripción                                                                       |
| ---------------------- | --------------------------------------------------------------------------------- |
| RF-06                  | Inicio de sesión por rol                                                          |
| RF-14                  | Administración de apiarios y colmenas, con carga inicial desde el Excel existente |
| RF-01                  | Registro de visita de diagnóstico                                                 |
| RF-11                  | Captura de coordenadas                                                            |
| RF-04                  | Búsqueda y filtrado                                                               |
| RF-08                  | Exportación a XLSX                                                                |
| RNF-02, RNF-03         | Operación sin conexión y persistencia local                                       |
| RNF-01, RNF-10, RNF-11 | Usabilidad con guantes y bajo sol                                                 |
| RNF-04 a RNF-08        | Autorización, cifrado, auditoría                                                  |

**Criterio de cierre:** CA-01, CA-03, CA-04, CA-05 y CA-06 aprobadas; las 13 pruebas de integridad en verde.

Con esta entrega la asociación deja de depender de la libreta.

## Entrega 2 · Cosecha, sanidad e informes

**Objetivo:** satisfacer la segunda situación de prueba (CA-02).

| Requisito | Descripción                          |
| --------- | ------------------------------------ |
| RF-02     | Registro de cosecha                  |
| RF-03     | Registro de sanidad y nutrición      |
| RF-05     | Los tres informes bimensuales        |
| RF-07     | Enmienda de registros                |
| RF-09     | Línea de tiempo de la colmena        |
| RF-16     | Consulta de la bitácora de auditoría |

**Criterio de cierre:** CA-02 aprobada.

Aquí se cumple el objetivo 3 del cliente: trazabilidad completa de «qué le hice» y «qué tocaba hacerle».

## Entrega 3 · Programación y análisis

**Objetivo:** cumplir el objetivo 2 del cliente, el cronograma de actividades.

| Requisito | Descripción                                             |
| --------- | ------------------------------------------------------- |
| RF-10     | Programación de actividades por colmena y apiario       |
| RF-13     | Consulta de pendientes en campo, sin conexión           |
| RF-12     | Identificación de colmenas más productoras por producto |
| RF-15     | Administración de usuarios                              |

Con RF-12 la asociación puede empezar a seleccionar castas para cría de abejas reina, que el cliente mencionó como aspiración a futuro.

## Extensiones candidatas

No forman parte del alcance acordado. Se registran porque el levantamiento las sugiere sin pedirlas, y conviene que el diseño no las impida.

| Extensión                                                    | Origen                                                                           | Observación                                                                                       |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Fotografías por registro                                     | El cliente hoy toma fotos y videos de lo que evidencia en la colmena             | Requiere definir almacenamiento y política de sincronización de archivos pesados en red rural     |
| Avisos por WhatsApp                                          | No marcada en la sección 11, pero el cliente usa WhatsApp para coordinar visitas | Reemplazaría el uso actual de mensajes para recordar pendientes                                   |
| Registro de servicios de polinización y rescate de enjambres | Actividades declaradas en la sección 2                                           | No se mencionan en la sección 6; confirmar si deben trazarse                                      |
| Trazabilidad de _Melipona/Trigona_                           | Producto declarado en la sección 2                                               | El manejo de abeja nativa sin aguijón difiere del de _Apis mellifera_; exigiría catálogos propios |
| Trazabilidad hasta el lote comercializado                    | Objetivo 3 del cliente menciona la calidad del producto cosechado                | Conectaría la cosecha con el envase vendido                                                       |

## Riesgo de planificación

Sin fecha ni presupuesto, el riesgo principal es la expansión progresiva del alcance. Las entregas anteriores son la defensa: cada una es independientemente útil y tiene un criterio de cierre verificable. La recomendación es acordar la Entrega 1 por escrito antes de iniciar la construcción.
