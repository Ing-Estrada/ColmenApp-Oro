# Auditoría UX de la interfaz de campo

Evaluación de la interfaz tal como estaba el 2026-12-01 (commit `0b6b0f0`), contra el contexto real de uso: de pie frente a una colmena abierta, con guantes de apicultura, al sol, con una mano ocupada y sin señal. Cada hallazgo indica dónde se observa, qué principio vulnera y cómo lo resuelve el rediseño. Los resultados medidos después del rediseño están en [`14-verificacion-ux.md`](14-verificacion-ux.md).

## Escala de severidad

| Severidad | Criterio en este dominio |
|---|---|
| **Crítica** | Puede perder datos de campo o dejar un registro en la colmena equivocada. Un registro perdido obliga a volver al apiario |
| **Alta** | Frena la tarea principal o exige reacomodar el teléfono con la mano enguantada |
| **Media** | Fricción repetida, o incumplimiento de una meta de la especificación de interfaz |
| **Baja** | Inconsistencia o deuda de mantenimiento sin efecto directo en campo |

Heurísticas citadas: H1 a H10 son las diez heurísticas de Nielsen (1994/2024); los criterios WCAG son de la versión 2.1; «MD» remite a Material Design 3.

## Hallazgos

| ID | Hallazgo | Dónde | Principio vulnerado | Severidad | Resolución |
|---|---|---|---|---|---|
| UX-01 | La identidad de la colmena sale de la pantalla al bajar por el formulario: el código aparece una vez arriba y el botón «Guardar» no la nombra. Registrar en la colmena equivocada es el error más costoso del dominio | Diagnóstico, cosecha, sanidad | H1 Visibilidad del estado; H5 Prevención de errores | Crítica | Franja de identidad fija (código, apiario y fecha) en todo formulario; el botón final dice «Guardar en BO-2007» |
| UX-02 | El diagnóstico vive solo en la memoria de la página: si el teléfono se bloquea, entra una llamada o el sistema cierra la aplicación, se pierden todas las respuestas y no hay forma de retomarlas | Diagnóstico | H5 Prevención de errores; H3 Control y libertad | Crítica | Borrador guardado en el dispositivo en cada paso, con sello «Guardado localmente · 10:42» y reanudación explícita |
| UX-03 | «Volver» sale del formulario sin confirmar y descarta lo capturado | Encabezado de los formularios | H3 Control y libertad; H5 | Crítica | El borrador persiste; salir a mitad de una inspección pide confirmación en una hoja inferior |
| UX-04 | No hay migas de pan: el formulario solo dice «Diagnóstico»; para saber el apiario hay que leer el rótulo, que también sale de la vista | Todas las pantallas de campo | H1; H6 Reconocer antes que recordar | Alta | Migas permanentes Apiario › Colmena › Inspección, colapsadas en móvil, con restauración del desplazamiento |
| UX-05 | El diagnóstico es un formulario largo de siete bloques sin indicación de avance; «Faltan N datos» solo aparece al intentar guardar | Diagnóstico | H1 | Alta | Formulario lineal de seis pasos con «Paso 3 de 6» y barra de progreso |
| UX-06 | Las acciones principales quedan arriba: «Diagnosticar BO-xxxx» en el apiario y las tres acciones de la colmena; volver y el conmutador de contraste están en las esquinas superiores | Apiario, colmena, encabezado | MD: acciones al alcance; especificación §2 (zona de pulgar) | Alta | Acción principal fija en el tercio inferior; navegación inferior; ajustes de tema en «Cuenta» |
| UX-07 | No hay navegación entre secciones: para ir a Actividades o al estado de envío hay que volver al inicio y bajar hasta los botones | Inicio | MD: barra de navegación; H7 Flexibilidad y eficiencia | Alta | Navegación inferior fija: Apiarios, Actividades, Envíos, Cuenta |
| UX-08 | El estado de envío se ve, pero para forzar el envío hay que ir a otra pantalla; el indicador no dice cuántas inspecciones faltan | Encabezado | H1; H7 | Media | Indicador global tocable que abre una hoja inferior con el detalle y «Enviar ahora» |
| UX-09 | Sin conexión solo cambia un ícono pequeño del encabezado; no hay un aviso que diga que los datos quedan a salvo | Encabezado | H1; especificación §5 | Media | Franja persistente «Sin conexión · los datos se guardan en el dispositivo» |
| UX-10 | Las cargas muestran un indicador giratorio a pantalla completa, sin la estructura del contenido | Todas | H1; NN/g: *skeleton screens* | Media | Esqueletos con la forma real del contenido, solo si la carga pasa de 300 ms |
| UX-11 | Los estados vacíos son una frase sin acción sugerida («Esta colmena aún no tiene registros») | Colmena, actividades, envío | H6; especificación §5 | Media | Ícono, explicación y acción: «Aún no hay inspecciones en esta colmena · Registrar la primera» |
| UX-12 | No hay retroalimentación al pulsar: ni estado presionado ni vibración. Con guantes, el tacto no informa si el toque entró | Opciones, pulsadores, botones | H1; MD: estados de interacción | Media | Estado presionado inmediato (escala 0,97) y vibración corta al confirmar, desactivable |
| UX-13 | Las opciones son solo texto; la marca de verificación aparece al elegir | Opciones de diagnóstico | H6; especificación §2 | Media | Opciones con texto e ícono; las escalas ordinales llevan un ícono de nivel |
| UX-14 | Para encontrar una colmena hay que recorrer la cuadrícula; con las 200 colmenas previstas se vuelve lento | Apiario | H7 | Media | Búsqueda por código con teclado numérico grande, sin teclado del sistema |
| UX-15 | Tamaños de letra en píxeles y alturas fijas en varios componentes: no se verificó el texto al 200 % | Hoja de estilos | WCAG 1.4.4 Cambio de tamaño del texto | Media | Escala tipográfica en `rem`; prueba automatizada al 200 % |
| UX-16 | Los colores de estado como texto (éxito 6,4:1, advertencia 5,8:1) cumplen AA pero no el 7:1 que pide el trabajo al sol | Estados, avisos | WCAG 1.4.6 (AAA, meta de campo) | Media | Paleta de campo recalculada: todo texto ≥ 7:1, verificado por prueba automática |
| UX-17 | 154 valores en píxeles en la hoja de estilos y 55 estilos en línea en los componentes | Hoja de estilos, componentes | Consistencia (H4) | Media | Tokens de diseño para color, tipografía, espaciado, radios, elevación, duraciones y curvas |
| UX-18 | No hay transiciones entre niveles: el cambio de Apiario a Colmena es abrupto | Navegación | H1 (continuidad); MD: movimiento | Baja | Transiciones direccionales de 250 ms con `transform` y `opacity`, y elemento compartido de la tarjeta de colmena |
| UX-19 | No hay modo oscuro para la revisión nocturna | Global | Preferencia del usuario | Baja | Tema oscuro derivado de los mismos tokens |
| UX-20 | Las confirmaciones son avisos insertos en la página, con estilos distintos en cada pantalla | Cerrar sesión, panel | H4 Consistencia | Baja | Hoja inferior única con asa y cierre por deslizamiento o botón |
| UX-21 | Dependencias que nada importa: `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `tailwindcss`, `autoprefixer` | `apps/pwa/package.json` | Mantenimiento | Baja | Retiradas |

## Lo que ya funciona y se conserva

- Objetivos táctiles de 56 px en opciones y 64 px en pulsadores y botón principal (RNF-01), medidos en las pruebas.
- Selección en lugar de escritura y notas por voz.
- Estados de sincronización distinguidos por forma además de color (WCAG 1.4.1).
- Grupos de opciones con navegación por flechas y regiones vivas para los cambios de estado (WCAG 4.1.3).
- La escritura local es la autoritativa: guardar nunca espera a la red.

## Puntos de la especificación que no aplican tal cual

| Pedido | Por qué no aplica | Qué se hace |
|---|---|---|
| «Eliminar inspección» con confirmación y Deshacer | Ningún registro de campo se modifica ni se elimina, por ningún rol (SRS §3.1, tabla 3 del formulario); lo impiden además los triggers de la base de datos | Solo se descarta un **borrador** sin guardar, con confirmación y Deshacer de 5 s. Un registro guardado se corrige con una enmienda (RF-07) |
| Pantalla de conflicto entre versión local y remota | Los registros son inmutables y cada uno nace con un identificador único del dispositivo: dos dispositivos nunca compiten por la misma fila ([`05-estrategia-offline-y-sincronizacion.md`](05-estrategia-offline-y-sincronizacion.md)) | El caso análogo es el registro que el servidor **rechaza**: pantalla de revisión con la causa en lenguaje claro, el dato local y la decisión del usuario. Nada se descarta solo |
| Rol «coordinador» | El SRS define dos roles | Las vistas de coordinador corresponden al panel del Apicultor Administrador |
| Identificación por QR o NFC | Las colmenas tienen el código pintado; no hay etiquetas (decisión del 2026-12-01) | Búsqueda por código con teclado numérico grande; el QR queda para cuando haya etiquetas |
| Campos de inspección nuevos (marcos de alimento, alzas, plagas…) | El diagnóstico tiene los siete datos del formulario del cliente (RF-01); ampliarlo exige validarlo con la asociación (decisión del 2026-12-01) | Los siete datos, en seis pasos |
