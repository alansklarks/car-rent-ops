#!/usr/bin/env bash
# Builds backend/target/car-rental-desktop.jar (Spring Boot fat jar).
# Usage: scripts/build-backend.sh [--skip-tests]
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/backend"
ARGS=(-q -DskipTests=false)
for a in "$@"; do
  if [ "$a" = "--skip-tests" ]; then ARGS=(-q -DskipTests=true); fi
done
# `clean` guards against stale classes produced by IDE batch compilers
# (ECJ "unresolved compilation problem" stubs were once packaged this way).
if [ -x ./mvnw ]; then
  ./mvnw "${ARGS[@]}" clean package
else
  mvn "${ARGS[@]}" clean package
fi
echo "Built: $ROOT/backend/target/car-rental-desktop.jar"
