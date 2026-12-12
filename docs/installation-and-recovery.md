# Installation, upgrades and recovery

## Installing

End users need **no separately installed Java, Node or database**:

1. Build or receive the native package (`scripts/package-app.sh`,
   see `packaging/README.md`) — `.deb`/`app-image` on Linux, `.exe`/`.msi`
   on Windows, `.dmg` on macOS. Output: `dist-app/CarRental/`.
2. Install it like any desktop app and launch **Car Rental**.
3. On first launch the app:
   - creates the per-user data directory (below),
   - creates and migrates the SQLite database (Flyway `V1__init`),
   - seeds default business settings and the additional-services catalog,
   - creates the default administrator `admin` / `admin123`
     (or `CARRENTAL_ADMIN_PASSWORD` if set in the environment),
   - starts the embedded backend on `127.0.0.1` and opens the UI.
4. Sign in and **change the admin password** (Settings → Your password),
   then set your business profile under Settings.

From source instead: `bash scripts/build-frontend.sh && bash scripts/build-backend.sh`
(Maven wrapper included — no system Maven needed), then
`java -jar backend/target/car-rental-desktop.jar` (needs JDK 21+), or
headless: add `--server-only` (port from `CARRENTAL_SERVER_PORT`,
default 18080; dev convention is 18081 so it can sit next to a desktop
instance on 18080).

## Data directories (preserved across upgrades)

| OS | Location |
|---|---|
| Linux | `$XDG_DATA_HOME/car-rental-ops` or `~/.local/share/car-rental-ops` |
| macOS | `~/Library/Application Support/CarRental` |
| Windows | `%APPDATA%\CarRental` |

Override with `CARRENTAL_DATA_DIR` (or `-Dcarrental.data-dir=...`).

```
database/car-rental.db     business data (SQLite, WAL)
backups/                   backup-YYYYMMDD-HHMMSS.db snapshots
documents/customers|vehicles|rentals/   uploaded files (≤10 MB, pdf/jpg/png/webp)
invoices/<year>/           generated invoice PDFs
logs/
config/                    app.lock, token-secret (0600)
```

Uninstalling the app does **not** delete this directory; deleting it
deletes all business data. Upgrades replace only the program files, so
the database and documents survive untouched.

## Backup

- **Automatic:** daily at 02:00 (Settings → “Automatic daily database
  backup”), kept to the configured retention count (default 30). Uses
  SQLite-safe `VACUUM INTO` snapshots; failures raise a notification.
- **Manual:** Settings → Backup & recovery → *Create backup now*, or
  `POST /api/backup` with an administrator token.
- The integrity check runs `PRAGMA quick_check` (also before each
  automatic backup).

Copy the `backups/` folder (or the whole data directory) off the machine
regularly for a real disaster-recovery copy.

## Restore

1. Settings → Backup & recovery → choose a backup → *Restore*.
2. The app validates the SQLite header, creates a **safety backup of the
   current database first**, then swaps the file and tells you to restart.
3. Restart the application; it reconnects to the restored database.
   If the restored schema is older than the app expects, Flyway migrates
   it forward on startup.

Manual equivalent: stop the app, copy a backup file over
`database/car-rental.db` (keep a copy of the current one), start the app.

## If something goes wrong

- **App won’t start / backend error screen:** check `logs/` in the data
  directory. Common causes: data directory not writable, or another
  instance already running (single-instance lock in `config/app.lock`).
- **Forgotten admin password:** an existing administrator can reset it
  under Users. With no admin access left, restore a backup (data as of
  that backup) — or, as a last resort, stop the app, move the data
  directory aside, relaunch to recreate a fresh `admin/admin123` account,
  and re-enter data. There is intentionally no backdoor.
- **Corrupt database:** restore the newest backup that passes the
  integrity check; keep the corrupt file for forensics.
- **WebView blank:** reload the window; in dev builds ensure the backend
  is reachable at the Vite proxy target (`VITE_BACKEND_URL`, default
  `http://127.0.0.1:18081`).
