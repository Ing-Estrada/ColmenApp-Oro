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
