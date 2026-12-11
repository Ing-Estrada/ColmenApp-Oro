# ColmenApp Oro

Sistema de **trazabilidad y control de colmenas** para la **Asociación de Apicultores Botón de Oro** (NIT 813013768-3), La Argentina, Huila, Colombia.

> Reemplaza la libreta de campo por un registro digital que funciona **sin internet**, se usa **con guantes puestos** y entrega la información consolidada en **Excel** al apicultor administrador.

[![CI](https://github.com/Ing-Estrada/ColmenApp-Oro/actions/workflows/ci.yml/badge.svg)](https://github.com/Ing-Estrada/ColmenApp-Oro/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![Licencia](https://img.shields.io/badge/licencia-propietaria-lightgrey)

---

## 1. El problema

La asociación registra hoy las visitas a los apiarios en cuaderno, fotos y mensajes de WhatsApp. El formulario de levantamiento de requerimientos (2026-12-01) identifica tres restricciones que dominan el diseño del sistema:

| Hallazgo del cliente                                               | Consecuencia de diseño                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| «Sacar la libreta es riesgoso porque hay que quitarse los guantes» | Interfaz de **toque grande y selección**, sin escritura libre obligatoria; dictado por voz opcional  |
| «Debe funcionar sin internet» y el uso es «en el campo»            | Arquitectura **offline-first**: la aplicación escribe primero en el dispositivo y sincroniza después |
| «Nadie debe modificar las observaciones de una visita previa»      | Registros **inmutables** (append-only) con corrección por enmienda y **bitácora de auditoría**       |

## 2. Alcance de la versión 1.0

Tres flujos de registro en campo, derivados de los requisitos funcionales RF-01 a RF-03:

1. **Visita de diagnóstico** — estado de la cámara de cría, número de cuadros, postura, reservas de miel, temperamento, notas y coordenadas.
2. **Registro de cosecha** — producto (miel, polen, propóleo), cantidad en kilogramos y tipo de miel.
3. **Registro de sanidad y nutrición** — producto aplicado, motivo, dosis y unidad.

Más: autenticación por rol, consulta y filtrado, reportes bimensuales, **exportación a XLSX** y programación de actividades por colmena.

Fuera de alcance en la v1.0: facturación electrónica DIAN, pagos en línea, integración contable y datos de clientes finales (el cliente los marcó como no disponibles o no aplicables).

## 3. Arquitectura

**Monolito modular** con cliente **PWA offline-first**. La decisión y sus alternativas descartadas están documentadas en [`docs/adr/`](docs/adr/).

```
┌──────────────────────────────┐        ┌──────────────────────────────┐
│  PWA (Next.js 15)            │        │  API (NestJS 11)             │
│  ┌────────────────────────┐  │ HTTPS  │  ┌────────────────────────┐  │
│  │ UI de campo (guantes)  │  │ JWT    │  │ Autenticación / RBAC   │  │
│  ├────────────────────────┤  │ ◄────► │  ├────────────────────────┤  │
│  │ Dexie / IndexedDB      │  │        │  │ Visitas y registros    │  │
│  │ Cola de sincronización │  │        │  │ (append-only)          │  │
│  ├────────────────────────┤  │        │  ├────────────────────────┤  │
│  │ Service Worker         │  │        │  │ Reportes y XLSX        │  │
│  └────────────────────────┘  │        │  ├────────────────────────┤  │
└──────────────────────────────┘        │  │ Auditoría              │  │
                                        │  └──────────┬─────────────┘  │
            ┌──────────────────────┐    └─────────────┼────────────────┘
            │ packages/shared      │                  ▼
            │ contratos Zod/tipos  │        ┌──────────────────────┐
            │ (API + PWA)          │        │ PostgreSQL 17        │
            └──────────────────────┘        │ triggers anti-UPDATE │
                                            └──────────────────────┘
```

## 4. Tecnologías

| Capa      | Tecnología                                         | Por qué                                                                             |
| --------- | -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cliente   | Next.js 15 · React 19 · TypeScript strict          | Un solo código para Android y escritorio; instalable como PWA sin pasar por tiendas |
| Offline   | Dexie 4 (IndexedDB) · Serwist (Workbox)            | Escritura local garantizada y cola de sincronización idempotente                    |
| UI        | TailwindCSS 4 · shadcn/ui · Radix                  | Componentes accesibles (WCAG 2.1 AA) y objetivos táctiles ≥ 56 px                   |
| API       | NestJS 11 · TypeScript strict                      | Modularidad e inyección de dependencias que sostienen la arquitectura limpia        |
| Datos     | PostgreSQL 17 · Prisma 6                           | Integridad referencial, migraciones versionadas y triggers de inmutabilidad         |
| Contratos | Zod en `packages/shared`                           | Una sola fuente de verdad validada en cliente y servidor                            |
| Seguridad | Argon2id · JWT access/refresh · Helmet · Throttler | Alineado con OWASP ASVS y OWASP Top 10                                              |
| Reportes  | ExcelJS                                            | Criterio de aceptación explícito del cliente (entrega en XLSX)                      |
| Pruebas   | Vitest · Supertest · Playwright                    | Unitarias, de integración y E2E incluido el modo sin conexión                       |
| Operación | Docker · Docker Compose · GitHub Actions           | Despliegue reproducible y respaldo semanal automatizado                             |

## 5. Estructura del repositorio

```
colmenapp-oro/
├── apps/
│   ├── api/                 # NestJS: dominio, aplicación, infraestructura
│   └── pwa/                 # Next.js: UI de campo y panel administrativo
├── packages/
│   └── shared/              # Enums de dominio, esquemas Zod, tipos y DTO
├── docs/
│   ├── 01-especificacion-requisitos-srs.md   # SRS (ISO/IEC/IEEE 29148)
│   ├── 02-arquitectura.md
│   ├── 03-modelo-de-datos.md
│   ├── 04-seguridad-y-privacidad.md
│   ├── 05-estrategia-offline-y-sincronizacion.md
│   ├── 06-plan-de-pruebas.md
│   ├── 07-despliegue-y-operacion.md
│   ├── 08-guia-de-estilo-ui.md
│   ├── 09-hoja-de-ruta.md
│   ├── 10-referencias.md
│   └── adr/                 # Registros de decisión de arquitectura
├── ops/scripts/             # Respaldo, restauración y utilidades
├── docker-compose.yml
└── .env.example
```

## 6. Puesta en marcha

Requisitos: Node.js ≥ 22, pnpm ≥ 9 y Docker.

```bash
git clone https://github.com/Ing-Estrada/ColmenApp-Oro.git
cd ColmenApp-Oro

cp .env.example .env          # ajuste las variables antes de continuar
pnpm install

docker compose up -d postgres # base de datos local
pnpm --filter @colmenapp/api prisma:migrate
pnpm --filter @colmenapp/api prisma:seed

pnpm dev                      # API en :3001 · PWA en :3000
```

Documentación interactiva de la API: `http://localhost:3001/docs` (solo en entornos no productivos).

## 7. Comandos frecuentes

| Comando                                                                          | Acción                                                                                                     |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                                                       | Levanta API y PWA en modo desarrollo                                                                       |
| `pnpm lint`                                                                      | ESLint y Prettier en todo el monorepo                                                                      |
| `pnpm typecheck`                                                                 | Verificación de tipos sin emitir                                                                           |
| `pnpm test`                                                                      | Pruebas unitarias y de integración                                                                         |
| `pnpm test:e2e`                                                                  | Pruebas E2E con Playwright, incluido el modo sin conexión                                                  |
| `pnpm build`                                                                     | Compilación de producción                                                                                  |
| `pnpm https:local`                                                               | HTTPS en la red local para probar en un celular ([docs/07](docs/07-despliegue-y-operacion.md), sección 10) |
| `pnpm --filter @colmenapp/api usuario:crear -- --usuario=… --rol=… --nombre="…"` | Crea un usuario desde la consola (el primer administrador)                                                 |
| `make backup`                                                                    | Respaldo lógico de la base de datos                                                                        |

## 8. Trazabilidad requisito → código

Cada requisito del SRS se referencia en el código y en las pruebas con su identificador (`RF-01`, `RNF-03`), de modo que la matriz de trazabilidad de [`docs/06-plan-de-pruebas.md`](docs/06-plan-de-pruebas.md) sea verificable con una búsqueda en el repositorio.

## 9. Licencia y titularidad

Software desarrollado para la Asociación de Apicultores Botón de Oro. Uso restringido conforme al acuerdo entre las partes; consulte [`LICENSE`](LICENSE).

## 10. Contacto técnico

Hector Jaime Estrada Toledo — [hjestrada.com](https://hjestrada.com)
