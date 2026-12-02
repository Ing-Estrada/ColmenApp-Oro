# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
versionamiento conforme a [SemVer](https://semver.org/lang/es/).

## [No publicado]

### Agregado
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

### Corregido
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

