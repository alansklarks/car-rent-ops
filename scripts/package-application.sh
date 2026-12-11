#!/usr/bin/env bash
# Package the desktop app with jpackage into a native installer/app-image.
#
# Prerequisites: JDK 21+ (jlink/jpackage), Maven, Node 18+. Native
# installer types additionally need: dpkg-deb (Linux .deb), WiX 3.x
# (Windows .exe/.msi), or macOS (for .dmg/.pkg, run on a Mac).
#
# Usage:
#   scripts/package-application.sh [app-image|deb|rpm|exe|msi|dmg|pkg]
# Defaults: app-image on any OS (no extra tooling needed). Business data
# is preserved across upgrades because the SQLite DB lives in the
# per-user data directory, not the installation directory.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TYPE="${1:-app-image}"
APP_NAME="CarRental"
VERSION="${VERSION:-1.0.0}"
OUT="$ROOT/packaging/output"
RUNTIME="$ROOT/packaging/runtime-image"
ICON_DIR="$ROOT/packaging/icons"

"$ROOT/scripts/build-frontend.sh"
"$ROOT/scripts/build-backend.sh"

JAR="$ROOT/backend/target/car-rental-desktop.jar"
[ -f "$JAR" ] || { echo "Missing $JAR" >&2; exit 1; }

echo "Building custom runtime image with JavaFX modules…"
rm -rf "$RUNTIME"
FX_JARS="$(find "$HOME/.m2/repository/org/openjfx" -name 'javafx-*.jar' | grep -v sources | grep -v javadoc | tr '\n' ':' || true)"
if [ -n "$FX_JARS" ]; then
  jlink --module-path "$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")/jmods:$HOME/.m2/repository/org/openjfx/javafx-base/${JAVAFX_VERSION:-23.0.2}:$HOME/.m2/repository/org/openjfx/javafx-graphics/${JAVAFX_VERSION:-23.0.2}:$HOME/.m2/repository/org/openjfx/javafx-controls/${JAVAFX_VERSION:-23.0.2}:$HOME/.m2/repository/org/openjfx/javafx-web/${JAVAFX_VERSION:-23.0.2}:$HOME/.m2/repository/org/openjfx/javafx-media/${JAVAFX_VERSION:-23.0.2}:$FX_JARS" \
    --add-modules java.se,jdk.unsupported,javafx.controls,javafx.web,javafx.swing \
    --output "$RUNTIME" --no-header-files --no-man-pages --compress=zip-6 2>/dev/null \
    || echo "WARNING: jlink with JavaFX modules failed; jpackage will use the JDK runtime (JavaFX then loads from the fat jar)."
fi

ICON_ARG=()
case "$(uname -s)" in
  Linux*)  [ -f "$ICON_DIR/car-rental.png" ]  && ICON_ARG=(--icon "$ICON_DIR/car-rental.png") ;;
  Darwin*) [ -f "$ICON_DIR/car-rental.icns" ] && ICON_ARG=(--icon "$ICON_DIR/car-rental.icns") ;;
  *)       [ -f "$ICON_DIR/car-rental.ico" ]  && ICON_ARG=(--icon "$ICON_DIR/car-rental.ico") ;;
esac

mkdir -p "$OUT" "$ROOT/packaging/input"
cp "$JAR" "$ROOT/packaging/input/"
# jpackage refuses to overwrite an existing app-image/installer of the same name.
rm -rf "$OUT/$APP_NAME" "$OUT/$APP_NAME-$VERSION"* 2>/dev/null || true

echo "Running jpackage (--type $TYPE)…"
# NOTE: launch via Spring Boot's JarLauncher (jar root) because the app classes
# live under BOOT-INF/classes in the fat jar; the manifest Start-Class points
# JarLauncher at com.example.carrental.CarRentalApplication.
jpackage \
  --type "$TYPE" \
  --input "$ROOT/packaging/input" \
  --dest "$OUT" \
  --name "$APP_NAME" \
  --app-version "$VERSION" \
  --vendor "Car Rental Desktop" \
  --description "Offline car rental management desktop application" \
  --main-jar car-rental-desktop.jar \
  --main-class org.springframework.boot.loader.launch.JarLauncher \
  ${ICON_ARG[@]+"${ICON_ARG[@]}"} \
  $("$RUNTIME/bin/java" -version >/dev/null 2>&1 && echo "--runtime-image $RUNTIME")

echo "Done. Output in $OUT (installer/app-image: $APP_NAME). First launch creates the data directory and the default admin user (see README)."
