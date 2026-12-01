#!/usr/bin/env bash
# Restauración de un respaldo de ColmenApp Oro.
#
# Uso: bash ops/scripts/restore.sh ops/backups/colmenapp-20261201T070000Z.sql.gz
#      make restore FILE=ops/backups/colmenapp-20261201T070000Z.sql.gz

set -Eeuo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

ARCHIVO="${1:-}"
if [[ -z "$ARCHIVO" ]]; then
  echo "Uso: $0 <ruta-del-respaldo.sql.gz>" >&2
  exit 1
fi
if [[ ! -f "$ARCHIVO" ]]; then
  echo "ERROR: no se encontró el archivo $ARCHIVO" >&2
  exit 1
fi

if [[ -f .env ]]; then
  # shellcheck disable=SC1091
  set -a; source .env; set +a
fi

: "${DATABASE_URL:?Falta DATABASE_URL. Configure su archivo .env}"

if ! gzip -t "$ARCHIVO"; then
  echo "ERROR: el archivo comprimido está corrupto. No se restaurará." >&2
  exit 1
fi

BASE_DESTINO="${DATABASE_URL##*/}"
BASE_DESTINO="${BASE_DESTINO%%\?*}"

cat <<ADVERTENCIA

ADVERTENCIA
  Va a restaurar:   $ARCHIVO
  Sobre la base:    $BASE_DESTINO

  La restauración SOBRESCRIBE los datos existentes. Los registros de campo
  creados después de la fecha de este respaldo se perderán, y como los
  registros son inmutables no hay forma de recuperarlos por otra vía.

  Si está recuperándose de un incidente, considere primero respaldar el estado
  actual: make backup

ADVERTENCIA

read -r -p "Escriba RESTAURAR para continuar: " CONFIRMACION
if [[ "$CONFIRMACION" != "RESTAURAR" ]]; then
  echo "Operación cancelada."
  exit 0
fi

echo "[$(date -u +%FT%TZ)] Restaurando..."
gunzip -c "$ARCHIVO" | psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --quiet

echo "[$(date -u +%FT%TZ)] Restauración terminada."
echo
echo "Verificando las reglas de integridad sobre la base restaurada..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/prisma/pruebas/integridad.sql

echo
echo "Compruebe ahora el conteo de registros y la fecha del más reciente:"
psql "$DATABASE_URL" -tc \
  "SELECT 'registros: ' || count(*) || ' | más reciente: ' || coalesce(max(fecha_evento)::text, 'ninguno') FROM registro_campo;"
