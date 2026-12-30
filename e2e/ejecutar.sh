#!/usr/bin/env bash
# Corre las pruebas de navegador contra un servidor Supabase SIMULADO (no toca ninguna cuenta real).
# Uso:   e2e/ejecutar.sh              # todas
#        e2e/ejecutar.sh hito_1_5     # solo una (hito_1_2, hito_1_3, hito_1_4, calendario, hito_1_5)
# Opcional: CHROME_PATH=/ruta/a/chrome para usar tu Chrome en vez del de Playwright.
set -uo pipefail
cd "$(dirname "$0")/.."
ENV_FILE=apps/web/.env.local
if [ -e "$ENV_FILE" ]; then
  echo "Ya existe $ENV_FILE. Renombralo antes de correr esto (el script lo reemplaza un rato y lo borra al terminar)." >&2
  exit 1
fi
export CAPTURAS="${CAPTURAS:-e2e/capturas}"
PIDS=()
limpiar() { rm -f "$ENV_FILE"; for p in "${PIDS[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap limpiar EXIT

printf 'VITE_SUPABASE_URL=http://127.0.0.1:54321\nVITE_SUPABASE_ANON_KEY=clave-de-prueba\n' > "$ENV_FILE"
python3 e2e/servidor_simulado.py >/tmp/tusunas-simulado.log 2>&1 & PIDS+=($!)
(cd apps/web && exec npx vite --port 5173 --strictPort --host 127.0.0.1 >/tmp/tusunas-vite.log 2>&1) & PIDS+=($!)

for i in $(seq 1 60); do
  if curl -s -o /dev/null http://127.0.0.1:5173 && curl -s -o /dev/null -X POST http://127.0.0.1:54321/__reset; then break; fi
  sleep 1
  [ "$i" = 60 ] && { echo "No arrancaron los servidores de prueba (mirá /tmp/tusunas-vite.log)." >&2; exit 1; }
done

PRUEBAS=("$@")
[ ${#PRUEBAS[@]} -eq 0 ] && PRUEBAS=(hito_1_2 hito_1_3 hito_1_4 calendario hito_1_5)
FALLAS=0
for p in "${PRUEBAS[@]}"; do
  curl -s -o /dev/null -X POST http://127.0.0.1:54321/__reset
  echo "=== $p"
  if python3 "e2e/$p.py"; then echo "--- $p: OK"; else echo "--- $p: FALLÓ"; FALLAS=$((FALLAS + 1)); fi
done
[ "$FALLAS" -eq 0 ] && echo "TODAS LAS PRUEBAS DE NAVEGADOR PASARON" || { echo "$FALLAS prueba(s) fallaron"; exit 1; }
