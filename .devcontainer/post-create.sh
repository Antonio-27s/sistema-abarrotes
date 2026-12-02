#!/usr/bin/env bash
set -euo pipefail
cd "${WORKSPACE_FOLDER:-$(git rev-parse --show-toplevel)}"
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install --frozen-lockfile
pnpm --filter @abarrotes/api prisma:generate
pnpm --filter @abarrotes/contracts build
printf '\nCodespace preparado. PostgreSQL y Redis se iniciarán automáticamente.\n'
