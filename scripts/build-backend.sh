#!/usr/bin/env bash
# Build the Spring Boot fat jar (includes the React static assets).
# Set SKIP_TESTS=1 to skip the test suite.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ "${SKIP_TESTS:-}" = "1" ]; then
  mvn -f backend/pom.xml package -DskipTests
else
  mvn -f backend/pom.xml package
fi
echo "Jar: $ROOT/backend/target/car-rental-desktop.jar"
