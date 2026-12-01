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
