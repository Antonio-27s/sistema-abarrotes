#!/usr/bin/env sh
set -eu
: "${DATABASE_URL:?DATABASE_URL es obligatorio}"
for file in database/migrations/*.sql; do
  [ -e "$file" ] || continue
  echo "Aplicando $file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$file"
done
