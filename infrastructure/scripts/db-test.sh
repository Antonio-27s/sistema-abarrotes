#!/usr/bin/env sh
set -eu
cleanup(){ docker compose -f docker-compose.test.yml down -v --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM
cleanup
docker compose -f docker-compose.test.yml up --abort-on-container-exit --exit-code-from sql-tests sql-tests
