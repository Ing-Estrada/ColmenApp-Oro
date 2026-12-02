.DEFAULT_GOAL := help
SHELL := /bin/bash
-include .env
export

.PHONY: help install dev db-up db-down migrate seed studio test lint typecheck build backup restore verify https-local

help: ## Muestra esta ayuda
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

install: ## Instala dependencias del monorepo
	pnpm install --frozen-lockfile

dev: ## Levanta API y PWA en desarrollo
	pnpm dev

db-up: ## Inicia PostgreSQL en Docker
	docker compose up -d postgres

db-down: ## Detiene PostgreSQL
	docker compose stop postgres

migrate: ## Aplica migraciones de Prisma
	pnpm --filter @colmenapp/api prisma:migrate

seed: ## Carga datos iniciales (roles, apiarios de ejemplo)
	pnpm --filter @colmenapp/api prisma:seed

studio: ## Abre Prisma Studio
	pnpm --filter @colmenapp/api prisma:studio

lint: ## Linting y formato
	pnpm lint && pnpm format:check

typecheck: ## Verificación de tipos
	pnpm typecheck

test: ## Pruebas unitarias y de integración
	pnpm test

verify: lint typecheck test ## Verificación completa previa a un pull request

build: ## Compilación de producción
	pnpm build

https-local: ## HTTPS en la red local para probar en un celular (requiere la PWA compilada en :3000)
	node ops/https-local/servidor-https.mjs

backup: ## Respaldo lógico de la base de datos
	bash ops/scripts/backup.sh

restore: ## Restaura un respaldo: make restore FILE=ruta.sql.gz
	bash ops/scripts/restore.sh $(FILE)
