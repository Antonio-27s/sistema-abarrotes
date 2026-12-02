#!/usr/bin/env sh
set -eu

export PGPASSWORD="${POSTGRES_PASSWORD}"

# Durante la inicialización PostgreSQL ya acepta conexiones por el socket
# Unix, aunque el listener TCP todavía puede no estar disponible.
for migration in /database/migrations/*.sql; do
  [ -f "$migration" ] || continue

  echo "Aplicando migración: $migration"

  psql \
    -h /run/postgresql \
    -U "${POSTGRES_USER}" \
    -d "${POSTGRES_DB}" \
    -v ON_ERROR_STOP=1 \
    -f "$migration"
done