#!/usr/bin/env sh
set -eu
DATABASE_URL="${1:-${DATABASE_URL:-}}"
if [ -z "$DATABASE_URL" ]; then echo "DATABASE_URL o primer argumento es obligatorio" >&2; exit 2; fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT current_setting('server_version_num')::int >= 160000 AS postgres_16_or_newer;"
for test_file in /database/tests/*.sql database/tests/*.sql; do
  [ -f "$test_file" ] || continue
  echo "Ejecutando prueba SQL: $test_file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$test_file"
done
