#!/usr/bin/env sh
set -eu

export PGPASSWORD="${POSTGRES_PASSWORD}"
DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:5432/${POSTGRES_DB}"

for migration in /database/migrations/*.sql; do
  [ -f "$migration" ] || continue
  echo "Aplicando migración: $migration"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done
