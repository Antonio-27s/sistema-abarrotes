#!/usr/bin/env sh
set -eu
docker compose down -v --remove-orphans
docker compose up -d postgres
echo "PostgreSQL reiniciado. Las migraciones se aplicarán durante la inicialización."
