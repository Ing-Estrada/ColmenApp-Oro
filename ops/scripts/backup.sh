#!/usr/bin/env bash
# Respaldo lógico de la base de datos de ColmenApp Oro.
#
# El cliente solicitó copia de seguridad semanal (sección 12 del formulario).
# Uso:  bash ops/scripts/backup.sh
# Cron: 0 2 * * 0 cd /ruta/ColmenApp-Oro && make backup >> /var/log/colmenapp-respaldo.log 2>&1

set -Eeuo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

if [[ -f .env ]]; then
  # shellcheck disable=SC1091
  set -a; source .env; set +a
fi

: "${DATABASE_URL:?Falta DATABASE_URL. Configure su archivo .env}"
DIRECTORIO="${BACKUP_DIR:-./ops/backups}"
SEMANAS_RETENCION="${BACKUP_RETENTION_WEEKS:-8}"

mkdir -p "$DIRECTORIO"

MARCA="$(date -u +%Y%m%dT%H%M%SZ)"
ARCHIVO="$DIRECTORIO/colmenapp-$MARCA.sql.gz"

echo "[$(date -u +%FT%TZ)] Iniciando respaldo -> $ARCHIVO"

# --no-owner y --no-privileges permiten restaurar en un servidor cuyo usuario
# de base de datos tenga otro nombre, que es el caso habitual al recuperarse
# en una máquina nueva.
pg_dump --no-owner --no-privileges --format=plain "$DATABASE_URL" | gzip -9 > "$ARCHIVO"

# Un archivo truncado por un corte a mitad del volcado pesaría poco y pasaría
# desapercibido hasta el día en que hiciera falta. Se verifica aquí.
TAMANO=$(stat -c%s "$ARCHIVO" 2>/dev/null || stat -f%z "$ARCHIVO")
if (( TAMANO < 1024 )); then
  echo "ERROR: el respaldo pesa $TAMANO bytes. Probablemente está truncado." >&2
  mv "$ARCHIVO" "$ARCHIVO.sospechoso"
  exit 1
fi

# Verificación de integridad del gzip: descomprime sin escribir a disco.
if ! gzip -t "$ARCHIVO"; then
  echo "ERROR: el archivo comprimido está corrupto." >&2
  exit 1
fi

echo "[$(date -u +%FT%TZ)] Respaldo completo: $(du -h "$ARCHIVO" | cut -f1)"

# Rotación por antigüedad.
DIAS=$(( SEMANAS_RETENCION * 7 ))
ELIMINADOS=$(find "$DIRECTORIO" -name 'colmenapp-*.sql.gz' -type f -mtime "+$DIAS" -print -delete | wc -l)
if (( ELIMINADOS > 0 )); then
  echo "Se eliminaron $ELIMINADOS respaldos de más de $SEMANAS_RETENCION semanas."
fi

cat <<'RECORDATORIO'

Recordatorio: un respaldo guardado en el mismo servidor que la base de datos no
protege contra la pérdida del servidor. Copie este archivo a un segundo destino
(almacenamiento en la nube de la asociación o disco externo).

Un respaldo no verificado no es un respaldo. El procedimiento de verificación
trimestral está en docs/07-despliegue-y-operacion.md, sección 5.
RECORDATORIO
