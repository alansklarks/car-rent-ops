#!/usr/bin/env bash
# Packages the standalone desktop application with jpackage.
#
# Usage:
#   scripts/package-app.sh [app-image|deb|rpm|dmg|msi|exe]
#
# Defaults to app-image. Installer types (deb/rpm on Linux, dmg on macOS,
# exe/msi on Windows) must be run on the matching OS. JDK 21+ with
# jpackage is required (JAVA_HOME respected). JAVAFX_VERSION must match
# backend/pom.xml (default 23.0.2).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TYPE="${1:-app-image}"
JAVAFX_VERSION="${JAVAFX_VERSION:-23.0.2}"

bash "$ROOT/scripts/build-frontend.sh"
bash "$ROOT/scripts/build-backend.sh" --skip-tests

JPACKAGE="${JAVA_HOME:+$JAVA_HOME/bin/}jpackage"
if ! command -v "$JPACKAGE" >/dev/null 2>&1; then
  echo "jpackage not found (looked for $JPACKAGE). Install JDK 21+ and set JAVA_HOME." >&2
  exit 1
fi

rm -rf "$ROOT/dist-app"
mkdir -p "$ROOT/dist-app"

# Stage only the platform JavaFX jars on the module path (the classifier-less
# stub jars are automatic modules and break jlink).
FX_STAGED="$ROOT/backend/target/javafx-libs-staged"
rm -rf "$FX_STAGED"
mkdir -p "$FX_STAGED"
case "$(uname -s)" in
  Linux*)  FX_SUFFIX="-linux.jar" ;;
  Darwin*) FX_SUFFIX="-mac.jar" ;;
  *)       FX_SUFFIX="-win.jar" ;;
esac
find "$HOME/.m2/repository/org/openjfx" -path "*/$JAVAFX_VERSION/*" -name "*$FX_SUFFIX" \
  -exec cp {} "$FX_STAGED"/ \; 2>/dev/null || true
if [ -z "$(ls -A "$FX_STAGED")" ]; then
  echo "No platform JavaFX jars found under ~/.m2/repository/org/openjfx (version $JAVAFX_VERSION)." >&2
  echo "Run scripts/build-backend.sh once so Maven downloads them (needs network on first build)." >&2
  exit 1
fi
ls "$FX_STAGED"

ICON_ARGS=()
case "$(uname -s)" in
  Linux*)  [ -f "$ROOT/packaging/icons/car-rental.png" ]  && ICON_ARGS=(--icon "$ROOT/packaging/icons/car-rental.png") ;;
  Darwin*) [ -f "$ROOT/packaging/icons/car-rental.icns" ] && ICON_ARGS=(--icon "$ROOT/packaging/icons/car-rental.icns") ;;
  *)       [ -f "$ROOT/packaging/icons/car-rental.ico" ]  && ICON_ARGS=(--icon "$ROOT/packaging/icons/car-rental.ico") ;;
esac

# Launch via Spring Boot's JarLauncher (jar root): the app classes live under
# BOOT-INF/classes in the fat jar, and the manifest Start-Class points the
# launcher at com.example.carrental.CarRentalApplication.
"$JPACKAGE" \
  --name CarRental \
  --app-version 1.0.0 \
  --vendor "Car Rental Desktop" \
  --description "Car Rental Desktop — standalone desktop application" \
  --input "$ROOT/backend/target" \
  --dest "$ROOT/dist-app" \
  --type "$TYPE" \
  --main-jar car-rental-desktop.jar \
  --main-class org.springframework.boot.loader.launch.JarLauncher \
  --module-path "$FX_STAGED" \
  --add-modules javafx.controls,javafx.web,java.desktop,java.naming,java.sql,java.management,java.xml,jdk.crypto.ec,java.security.jgss,java.security.sasl,java.rmi,java.instrument,java.prefs,java.sql.rowset,java.compiler,jdk.unsupported,jdk.security.auth \
  "${ICON_ARGS[@]}"

echo "Package ($TYPE) created in: $ROOT/dist-app"
