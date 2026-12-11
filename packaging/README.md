# Packaging with jpackage

`scripts/package-application.sh` builds the frontend, packages the
backend fat jar, creates a custom runtime image with the JavaFX modules,
and runs `jpackage`.

```bash
scripts/package-application.sh            # portable app-image (any OS, no extra tooling)
scripts/package-application.sh deb        # Linux .deb      (needs dpkg-deb)
scripts/package-application.sh rpm        # Linux .rpm      (needs rpmbuild)
scripts/package-application.sh exe        # Windows .exe    (needs WiX 3.x, on Windows)
scripts/package-application.sh msi        # Windows .msi    (needs WiX 3.x, on Windows)
scripts/package-application.sh dmg        # macOS .dmg      (needs macOS + Xcode CLT)
```

Environment overrides: `VERSION` (default `1.0.0`), `JAVAFX_VERSION`
(default `23.0.2`, must match `backend/pom.xml`), `SKIP_TESTS=1`.

## What the package contains

- The Spring Boot fat jar (`car-rental-desktop.jar`) with the React
  production assets already inside (`static/`), SQLite JDBC, Flyway,
  PDF/Excel libraries.
- A bundled JRE runtime image including `javafx.controls`, `javafx.web`
  and `javafx.swing` — end users install nothing separately.
- Icons: `icons/car-rental.png` (Linux), `car-rental.ico` (Windows),
  `car-rental.icns` (macOS). Regenerate with Pillow from the same drawing
  code used originally (rounded blue square, car silhouette).

## Data preservation

The installer contains **no database**. On first launch the app creates
its data directory under the per-user OS location (see the root README),
so installing/uninstalling/upgrading the package never touches business
data, documents or backups.

## Verifying a package

1. Install on a clean machine/VM without a JDK.
2. Launch, sign in as `admin` / `admin123`, change the password.
3. Create a vehicle + customer, make a reservation, start and complete a
   rental, download an invoice PDF (install a PDF viewer if the OS lacks one).
4. Quit via the tray menu, relaunch — data must persist.
5. Upgrade: build a newer package, install over the old one, relaunch —
   data must still be intact and migrated.
