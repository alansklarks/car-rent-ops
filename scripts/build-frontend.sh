#!/usr/bin/env bash
# Build the React production bundle and copy it into the backend's static
# resources so Spring Boot serves it (including inside the JavaFX WebView).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT/frontend"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
npm run build

STATIC="$ROOT/backend/src/main/resources/static"
mkdir -p "$STATIC"
find "$STATIC" -mindepth 1 ! -name '.gitkeep' -delete
cp -R dist/. "$STATIC"/
echo "Frontend copied to $STATIC"
