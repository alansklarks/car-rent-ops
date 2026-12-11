#!/usr/bin/env bash
# Development mode: headless backend on http://127.0.0.1:18080 plus the Vite
# dev server on http://localhost:5173 (API proxied). Ctrl-C stops both.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="${CARRENTAL_DATA_DIR:-$ROOT/.run/data}"
mkdir -p "$DATA_DIR"

"$ROOT/scripts/build-backend.sh"

echo "Starting backend (headless) on 127.0.0.1:18080, data dir: $DATA_DIR"
CARRENTAL_DATA_DIR="$DATA_DIR" java -jar "$ROOT/backend/target/car-rental-desktop.jar" \
  --server --server.port="${CARRENTAL_PORT:-18080}" &
BACKEND_PID=$!
trap 'kill $BACKEND_PID 2>/dev/null || true' EXIT INT TERM

cd "$ROOT/frontend"
[ -d node_modules ] || npm install
npm run dev
