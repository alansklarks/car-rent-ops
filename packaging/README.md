# Packaging with jpackage

`scripts/package-app.sh` builds the frontend, packages the backend fat
jar, stages the platform JavaFX modules, and runs `jpackage`. Output
lands in `dist-app/` (same convention as hotel-ops).

```bash
bash scripts/package-app.sh            # portable app-image (any OS, no extra tooling)
bash scripts/package-app.sh deb        # Linux .deb      (needs dpkg-deb)
bash scripts/package-app.sh rpm        # Linux .rpm      (needs rpmbuild)
bash scripts/package-app.sh exe        # Windows .exe    (needs WiX 3.x, on Windows)
bash scripts/package-app.sh msi        # Windows .msi    (needs WiX 3.x, on Windows)
bash scripts/package-app.sh dmg        # macOS .dmg      (needs macOS + Xcode CLT)
```

Environment overrides: `JAVA_HOME` (jpackage is taken from it when set),
`JAVAFX_VERSION` (default `23.0.2`, must match `backend/pom.xml`).

## What the package contains

- The Spring Boot fat jar (`car-rental-desktop.jar`) with the React
  production assets already inside (`static/`), SQLite JDBC, Flyway,
  PDF/Excel libraries. It is launched via Spring Boot's `JarLauncher`
  (the app classes live under `BOOT-INF/classes` in the fat jar).
- A bundled JRE runtime image built by jpackage from the JDK plus the
  JavaFX modules on the module path — end users install nothing separately.
- Icons: `icons/car-rental.png` (Linux), `car-rental.ico` (Windows),
  `car-rental.icns` (macOS), generated from one drawing (rounded blue
  square, car silhouette).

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
