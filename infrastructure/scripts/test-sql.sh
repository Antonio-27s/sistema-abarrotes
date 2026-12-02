#!/usr/bin/env sh
set -eu
DATABASE_URL="${1:-${DATABASE_URL:-}}"
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL o primer argumento es obligatorio" >&2
  exit 2
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -c "SELECT current_setting('server_version_num')::int >= 160000 AS postgres_16_or_newer;"

if [ -d /database/tests ]; then
  TEST_DIR=/database/tests
elif [ -d database/tests ]; then
  TEST_DIR=database/tests
else
  echo "No se encontró el directorio de pruebas SQL" >&2
  exit 2
fi

for test_file in "$TEST_DIR"/*.sql; do
  [ -f "$test_file" ] || continue
  echo "Ejecutando prueba SQL: $test_file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$test_file"
done
