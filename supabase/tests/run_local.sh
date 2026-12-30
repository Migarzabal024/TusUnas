#!/usr/bin/env bash
# Prueba rápida sobre un Postgres común (sin Supabase): crea una base vacía,
# simula lo mínimo de Supabase, aplica las migraciones y corre las pruebas.
# Uso: PGHOST=... PGUSER=... supabase/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="turnos_test_$$"
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do
  echo "aplicando $f"
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/aislamiento.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/servicios_y_pagina.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/agenda.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/turnos.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/adicionales.sql
