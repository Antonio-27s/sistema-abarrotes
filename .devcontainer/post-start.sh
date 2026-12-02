#!/usr/bin/env bash
set -euo pipefail
cd "${WORKSPACE_FOLDER:-$(git rev-parse --show-toplevel)}"
docker compose up -d postgres redis
printf 'Esperando PostgreSQL'
for _ in $(seq 1 60); do
  if docker compose exec -T postgres pg_isready -U "${POSTGRES_USER:-abarrotes}" -d "${POSTGRES_DB:-abarrotes}" >/dev/null 2>&1; then
    printf '\nPostgreSQL y Redis están listos. Ejecuta: pnpm dev\n'
    exit 0
  fi
  printf '.'
  sleep 2
done
printf '\nPostgreSQL no respondió. Revisa: docker compose logs postgres\n' >&2
exit 1
