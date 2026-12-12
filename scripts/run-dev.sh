#!/usr/bin/env bash
# Development mode (both processes, Ctrl-C stops both):
# backend server-only on http://127.0.0.1:18081 + Vite dev server on
# http://127.0.0.1:5173 (proxies /api to the backend).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${CARRENTAL_DATA_DIR:-/tmp/car-rental-dev}"
mkdir -p "$DATA_DIR"

bash "$ROOT/scripts/build-backend.sh"

echo "Starting backend (--server-only) on 127.0.0.1:${CARRENTAL_SERVER_PORT:-18081}, data dir: $DATA_DIR"
CARRENTAL_SERVER_PORT="${CARRENTAL_SERVER_PORT:-18081}" CARRENTAL_DATA_DIR="$DATA_DIR" \
  java -jar "$ROOT/backend/target/car-rental-desktop.jar" --server-only &
BACKEND_PID=$!
trap 'kill $BACKEND_PID 2>/dev/null || true' EXIT INT TERM

cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
npm run dev
