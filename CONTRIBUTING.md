# Guía de contribución

## Flujo de trabajo

El repositorio sigue _trunk-based development_ con ramas de vida corta.

```
main            rama protegida, siempre desplegable
└── feat/RF-02-registro-cosecha
└── fix/RNF-03-cola-sincronizacion
└── docs/srs-matriz-trazabilidad
```

1. Cree la rama desde `main` con el prefijo `feat/`, `fix/`, `docs/`, `refactor/`,
   `test/` o `chore/`, seguido del identificador del requisito cuando aplique.
2. Trabaje en incrementos pequeños y verificables.
3. Ejecute `pnpm lint && pnpm typecheck && pnpm test` antes de abrir el _pull request_.
4. Abra el _pull request_ contra `main` usando la plantilla del repositorio.

## Mensajes de _commit_

Se exige [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/),
validado por `commitlint`:

```
feat(registros): permitir enmienda de diagnóstico sin mutar el original

Implementa RF-07. La corrección crea un registro nuevo que referencia al
original y queda asentada en la bitácora de auditoría.

Refs: RF-07, RNF-08
```

Tipos admitidos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
`build`, `ci`, `chore`, `revert`.

## Criterios de aceptación de un _pull request_

- [ ] Integración continua en verde.
- [ ] Cobertura de pruebas no inferior a la de `main`.
- [ ] Requisitos afectados citados por identificador (`RF-xx`, `RNF-xx`).
- [ ] Sin secretos, credenciales ni datos reales de la asociación en el código.
- [ ] Documentación actualizada cuando el cambio altera contratos o despliegue.
- [ ] Decisión registrada como ADR cuando el cambio es arquitectónico.

## Convenciones de código

- TypeScript en modo `strict`; se prohíbe `any` implícito y explícito sin
  justificación en comentario.
- Nombres de dominio en español (`Colmena`, `Apiario`, `Visita`), vocabulario
  técnico en inglés cuando es idiomático del ecosistema (`controller`, `guard`).
- Toda validación de entrada se declara una sola vez en `packages/shared` y se
  reutiliza en API y PWA.
- Los comentarios explican decisiones, no describen lo que el código ya dice.
