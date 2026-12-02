#!/usr/bin/env sh
set -eu
if ! command -v docker >/dev/null 2>&1; then echo "Docker no está instalado o no está en PATH." >&2; exit 1; fi
if ! docker info >/dev/null 2>&1; then echo "El daemon de Docker no está disponible para el usuario actual." >&2; exit 1; fi
docker compose version >/dev/null
echo "Docker y Docker Compose están disponibles."
