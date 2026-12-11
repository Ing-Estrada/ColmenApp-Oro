# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
versionamiento conforme a [SemVer](https://semver.org/lang/es/).

## [No publicado]

### Agregado

- El registrador puede marcar en campo una colmena que aún no está en el
  catálogo, sin conexión; se envía antes que sus registros (RF-01).
- Campo opcional «Acompañante» en las visitas, con los nombres recientes a un
  toque; también sale en el XLSX (RF-01).
- Filtros por cantidades en el panel (cuadros, postura, reservas, kilogramos)
  sobre los valores vigentes (RF-04).
- Pantalla «Necesidades» del panel: lo que falta por apiario (RF-05).
- La corrección de un registro solo se permite hasta la siguiente visita a la
  misma colmena; después, el cambio va en el registro nuevo (RF-07).
- Autorización de tratamiento de datos personales al entrar, con versión y
  fecha guardadas; el servidor la exige (SRS §7, Ley 1581). El texto es un
  borrador para que la asociación lo revise.
- Configuración de ESLint 9 y verificación de integridad de la base en CI.

- Estructura inicial del monorepo (API, PWA y paquete de contratos compartidos).
- Especificación de requisitos de software (SRS) derivada del formulario de
  levantamiento del 2026-12-01.
- Modelo de datos con registros inmutables y bitácora de auditoría.
- Decisiones de arquitectura ADR-0001 a ADR-0005.
- Integración continua con verificación de tipos, linting, pruebas y auditoría
  de dependencias.
- Pruebas de exportación a XLSX (10) que verifican el archivo generado
  reabriéndolo, incluidas la fórmula de total y el autofiltro.
- `pnpm-lock.yaml`, requerido por `pnpm install --frozen-lockfile` en la
  integración continua.
- Interfaz de campo de la PWA: ingreso, apiarios, colmenas con línea de tiempo
  (RF-09), registro de diagnóstico, cosecha y sanidad (RF-01 a RF-03),
  actividades pendientes sin conexión (RF-13) y estado de envío. Controles de
  56/64 px, selección en lugar de escritura, dictado de notas, GPS en segundo
  plano y modo de alto contraste persistente.
- Panel del administrador: consulta con filtros y periodos bimestrales (RF-04,
  RF-05), descarga en XLSX (RF-08), programación de actividades (RF-10) y
  bitácora de auditoría (RF-16).
- API: autenticación con refresco rotatorio en cookie `HttpOnly` y detección de
  reutilización, guarda global de autenticación, catálogo de campo,
  sincronización por lotes, consulta y exportación de registros, actividades,
  bitácora y `/health`.
- Service worker (Serwist) que precarga las pantallas de campo para abrir sin
  red; las respuestas de la API nunca se guardan en caché.
- Migración inicial de Prisma (`20261201000000_inicial`), que faltaba: la
  migración de integridad presuponía tablas que nadie creaba.
- Iconos PNG de la PWA referenciados por el manifiesto y `favicon.ico`.
- Corrección de registros propios (RF-07): «Corregir este registro» en la línea
  de tiempo de la colmena, con los mismos controles del formulario y un motivo
  obligatorio. Funciona sin conexión: la enmienda viaja en la cola después de
  su registro original. El original no se modifica; la línea de tiempo, el
  panel, el Excel y la clasificación de productividad muestran el valor
  vigente y qué cambió, quién, cuándo y por qué.
- Panel «Más productoras» (RF-12): kilos por colmena y producto en el periodo,
  con el temperamento y la cámara de cría del último diagnóstico, como insumo
  para elegir colmenas madre de la cría de reinas.
- Panel «Apiarios y colmenas» (RF-14): alta y edición de apiarios y colmenas,
  desactivación y cambio de estado sin borrar historial, y carga inicial desde
  Excel con plantilla, vista previa fila por fila y creación todo o nada; la
  bitácora guarda el archivo, la hoja y la fila de origen de cada colmena.
- Panel «Usuarios» (RF-15): alta con contraseña generada, edición, cambio de
  rol, desactivación, restablecimiento con contraseña temporal mostrada una
  sola vez y cierre remoto de sesiones. Nadie puede desactivarse a sí mismo y
  siempre queda un administrador activo.
- «Mi cuenta» para ambos roles: cambio de la propia contraseña, que cierra las
  demás sesiones y mantiene la de este dispositivo.
- `src/scripts/crear-usuario.ts`, al que remitía la guía de despliegue para
  crear el primer administrador y que no existía.
- HTTPS en la red local para probar en un celular (`pnpm https:local`): CA de
  desarrollo restringida a direcciones privadas, certificado para la IP del
  equipo y página para instalarlo en el teléfono (docs/07, sección 10).
- La PWA reenvía `/api/v1` a la API: un solo origen para el navegador, sin
  CORS, y un solo certificado HTTPS. Es el valor por omisión.
- Pruebas: 14 de enmiendas en `packages/shared`; 15 en la API para la carga
  desde Excel, la clasificación de productividad y la contraseña temporal.
- Rediseño de la interfaz de campo según la especificación de interfaz
  (docs/11 a 14):
  - Migas permanentes, colapsadas en el teléfono, y franja fija con la
    identidad de la colmena.
  - Inspección en seis pasos con «Paso N de 6», guardado en el teléfono en
    cada paso y reanudación explícita desde Apiarios.
  - Navegación inferior fija e indicador global de envío, tocable, con
    «Enviar ahora».
  - Hojas inferiores con asa. Descartar un borrador pide confirmación y
    ofrece «Deshacer» durante 5 s.
  - Búsqueda de colmena con teclado numérico grande, opciones con texto e
    ícono y vibración desactivable.
  - Esqueletos de carga, y estados vacíos y de error que proponen una acción.
  - Tres temas (claro de campo, alto contraste y oscuro) en Cuenta › Ajustes.
  - Transiciones direccionales y elemento compartido entre la tarjeta y la
    colmena. El movimiento se reduce solo en equipos modestos.
- Tokens de diseño en `apps/pwa/src/app/globals.css`: color, tipografía en
  `rem`, espaciado, objetivos táctiles, radios, elevación, íconos, duraciones
  y curvas. Todo texto alcanza 7:1 en los tres temas, y una prueba lo
  verifica junto con la ausencia de valores literales.
- Pruebas de interfaz: 56 unitarias (Vitest y Testing Library) y 11 de punta
  a punta (Playwright) con el trabajo de campo completo en modo avión,
  incluidos retroceso, reanudación, recuperación de errores y sincronización.
- Documentación: auditoría UX, mapa de navegación, patrones de interfaz y
  verificación con resultados medidos. Se actualizan la guía de estilo, el
  plan de pruebas y las referencias.

### Cambiado

- El tema se elige en Cuenta › Ajustes. Antes había un conmutador de alto
  contraste en el encabezado.
- Se retiran de la PWA dependencias que nada usaba: `@tanstack/react-query`,
  `react-hook-form`, `@hookform/resolvers`, `tailwindcss` y `autoprefixer`.
  Se agregan, solo para pruebas, `happy-dom`, `@testing-library/react` y
  `@testing-library/dom`.

### Corregido

- CI fallaba al instalar porque fijaba una versión de pnpm distinta de la de
  `packageManager`; ahora la toma de ahí.
- `pnpm lint` no corría por falta de configuración plana de ESLint 9, y
  `format:check` fallaba en 83 archivos.

- Sin red, cada cambio de pantalla recargaba la página entera: el service
  worker no tenía el contenido de navegación que pide Next.js. Ahora lo
  precarga para cada pantalla de campo (UX-22).
- En el teléfono, la barra inferior bajaba y volvía a subir durante cada
  transición, y un toque rápido en «Inspeccionar» caía en la navegación
  (UX-23).
- Un guardado diferido revivía el borrador después de descartarlo o de
  guardar el registro, y Apiarios ofrecía «Continuar» una inspección ya
  guardada (UX-24).
- Recargar la página con un refresco de sesión en vuelo cerraba la sesión
  (UX-25).
- El indicador de envío no incluía su texto visible en el nombre accesible, y
  con un solo registro decía «1 pendientes» (UX-26).
- `tsconfig.json` de la API incluía `prisma/seed.ts` fuera de `rootDir`, lo que
  impedía la verificación de tipos. Los scripts que se ejecutan con `tsx` pasan
  a `tsconfig.scripts.json`.
- Opciones de Helmet y de pino que se pasaban como `undefined` explícito,
  incompatible con `exactOptionalPropertyTypes`.
- La bitácora de auditoría asignaba `null` a una columna JSON de Prisma, que
  distingue el valor JSON nulo de la columna vacía (`Prisma.DbNull`).
- El callback de `Dexie.modify` en la cola de sincronización devolvía el
  resultado de `Object.assign`, y Dexie interpreta un valor devuelto como señal
  de control.
- Acceso a `process.env` por propiedad en la PWA, incompatible con
  `noPropertyAccessFromIndexSignature`.
- La CSP de la PWA declaraba `connect-src` con la ruta de la API sin barra
  final, lo que en CSP solo coincide con esa URL exacta y bloqueaba todas las
  llamadas a la API. Ahora se declara el origen.
- `ValidationPipe` global de NestJS exigía `class-validator`, descartado en
  ADR-0005; la validación se hace con Zod por ruta.
- Faltaba `pino-pretty`, usado por el registro de eventos en desarrollo.
- CORS no exponía `Content-Disposition`: el XLSX se descargaba sin su nombre.
- En desarrollo la CSP bloqueaba `eval`, que la recarga en caliente necesita.
- La sincronización guardaba las enmiendas sin comprobar nada: ni que el
  registro fuera de quien lo corrige, ni que los valores cumplieran las reglas
  del tipo. Ahora se validan en el servidor, se asientan en la bitácora y un
  intento sobre un registro ajeno queda como «Intento de modificación
  bloqueado».
- `docker-compose.yml` no pasaba `NEXT_PUBLIC_API_URL` al construir la imagen
  de la PWA, que la incrusta al compilar.
- La API no leía el `.env` de la raíz del monorepo al arrancar con `pnpm dev`
  o `pnpm start`; ahora lo lee sin reemplazar variables ya definidas.
- En Windows con Git Bash, una `NEXT_PUBLIC_API_URL` que empieza con «/» llega
  convertida en ruta de Windows; la compilación se detiene con una explicación.
- Los campos numéricos del panel rechazaban la coma decimal («2,2041»).
- Apiarios y usuarios se ordenaban con los inactivos al final: la fila se movía
  bajo el cursor justo después de desactivarla.
- La IP de la bitácora y el límite de intentos usan la del dispositivo cuando
  la API está detrás de un proxy de confianza (`API_TRUST_PROXY`).
- `integridad.sql` creaba «Apiario El Jardín» como dato de prueba y fallaba
  por unicidad sobre una base con la carga inicial; ahora usa nombres propios.
