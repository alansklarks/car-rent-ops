# Car Rental Desktop

A standalone desktop car rental management system: **Java 21 + Spring Boot**
backend (business logic, REST API, SQLite), **React + TypeScript** frontend
rendered in a **JavaFX WebView**, and a native **system-tray** interface —
no separately installed web server, Java runtime or browser required, and
it works completely offline. One Java process: JavaFX window + embedded
backend + database, with the UI served by the backend over `127.0.0.1` only.

See `docs/installation-and-recovery.md` for installation, upgrade and
recovery details, and `packaging/README.md` for the jpackage notes.

## Quick start

### Desktop application (recommended)

```bash
bash scripts/package-app.sh app-image   # Linux; use deb/dmg/exe/msi on the target OS
./dist-app/CarRental/bin/CarRental      # Windows: dist-app\CarRental\CarRental.exe
```

On first run the app creates the OS data directory (see below), initializes
the SQLite schema (Flyway), seeds default settings and the
additional-services catalog, and creates the default administrator:

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Administrator |

Set `CARRENTAL_ADMIN_PASSWORD` before first launch for a custom initial
password. Change the password after first login (Settings → Your password).
Only a single instance runs at a time (single-instance lock), so a second
launch just points you to the running one.

### Developer / server mode

```bash
bash scripts/build-frontend.sh        # npm build -> backend static assets
bash scripts/build-backend.sh         # Maven wrapper, no system Maven needed
CARRENTAL_SERVER_PORT=18081 CARRENTAL_DATA_DIR=/tmp/car-dev \
  java -jar backend/target/car-rental-desktop.jar --server-only
# API + UI at http://127.0.0.1:18081 (desktop mode defaults to port 18080,
# overridable via CARRENTAL_SERVER_PORT / -Dcarrental.port)
```

Frontend-only development with hot reload:

```bash
# terminal 1: backend in server mode on port 18081 with a scratch data dir
CARRENTAL_SERVER_PORT=18081 CARRENTAL_DATA_DIR=/tmp/car-dev \
  java -jar backend/target/car-rental-desktop.jar --server-only
# terminal 2:
cd frontend && npm install && npm run dev   # http://127.0.0.1:5173 (proxies /api)

# or both at once:
bash scripts/run-dev.sh
```

Requirements: JDK 21+ (Maven wrapper included), Node.js 18+.

## Daily workflow

Vehicle setup → Customer registration (driving license on file) → Reservation
(backend price quote) → Calendar check → Rental start / handover (mileage,
fuel, condition, photos) → Active rental (extensions, extra payments,
inspections) → Return & completion (final charges, deposit applied) →
Invoice generated → Vehicle available again. Maintenance, when recorded,
creates a matching expense automatically.

Key rules enforced **by the backend**:

- A vehicle cannot have overlapping pending/confirmed reservations or active
  rentals — double-booking is rejected.
- All prices are calculated server-side (`BigDecimal`): cheapest
  week/month decomposition of the rental period, weekend surcharge,
  discounts, tax, additional services and deposit. Reservation price
  snapshots are kept when a reservation becomes a rental, so later
  vehicle-price changes don't rewrite history. The UI never trusts
  client-sent totals.
- Starting a rental requires a customer with a valid (unexpired) driving
  license and a vehicle that is not archived, out of service or under
  maintenance.
- Completing a rental calculates late-return, excess-mileage, fuel and
  damage charges, applies the deposit (capped at the held amount), records
  the outstanding balance and generates the invoice.
- Vehicle/customer deletion is archive-only; rental and payment history is
  always preserved.

## Desktop behaviour

- Closing the main window minimizes to the **system tray** (configurable
  in Settings); **Exit Application** from the tray quits the backend
  cleanly (scheduled tasks stop, database closes, lock released).
- Tray menu: Open Application, Dashboard, New Reservation, New Rental,
  Available Vehicles, Active Rentals, Notifications, Backup Database,
  a live **Server Status** item, **Settings** (opens a native desktop
  Settings window, independent of the web UI — works even if the embedded
  server/WebView fails), a **Start at System Startup** checkbox, About,
  Exit Application. The native Settings window (mirroring hotel-ops)
  provides: server port (restart required), database location, theme,
  database status/last backup, minimize-to-tray, start-minimized,
  desktop notifications, autostart, manual backup now, and open
  logs/backup directories. Window size/position are remembered across
  launches.
- While minimized, the backend keeps running: scheduled daily checks
  (reservations starting today/tomorrow, upcoming/overdue returns,
  insurance/registration/inspection and maintenance expiries, driving
  license expiries) and automatic backups keep working, and alerts appear
  as desktop notifications and in the in-app notification center.
- The **Settings** page configures the business profile, currency, pricing
  defaults (tax, deposit %, late fee, mileage/fuel rates), invoice prefix,
  theme, minimize-to-tray and backup retention; it also runs integrity
  checks and backup/restore. If the tray is unavailable (headless Linux),
  the app still runs normally and window controls remain available.
- Tray backends: on Linux the app first registers a **StatusNotifierItem**
  over D-Bus (displayed by GNOME/Ubuntu via the `ubuntu-appindicators`
  extension and by KDE Plasma natively), and falls back to the classic
  `java.awt` tray — which mutter also embeds into the top bar for
  XWayland apps on Ubuntu. The tray must be installed before Spring Boot
  starts (Boot otherwise forces `java.awt.headless=true` and AWT can
  never show an icon), mirroring hotel-ops. The tray can be turned off
  entirely with `-Dcarrental.tray-enabled=false`
  (or `CARRENTAL_TRAY_ENABLED=false`).

## Data locations

Data is stored **outside** the installation directory, so updates never
overwrite the rental database:

| OS | Directory |
|---|---|
| Linux | `~/.local/share/car-rental-ops/` (`database/car-rental.db`, `backups/`, `documents/`, `invoices/`, `logs/`, `config/`) |
| Windows | `%APPDATA%/CarRental/` |
| macOS | `~/Library/Application Support/CarRental/` |

`CARRENTAL_DATA_DIR` (and `CARRENTAL_DB_PATH` for the database file itself)
override these locations. Uninstalling the app leaves this directory in
place; upgrades reuse it (Flyway migrates the schema forward).

## Backup & restore

- **Manual backup:** Settings → Backup & recovery → *Create backup now*, or
  `POST /api/backup` (Administrator). Backups use SQLite `VACUUM INTO`
  (consistent snapshot) into the `backups/` directory, pruned to the
  configured retention count. Automatic daily backups run at 02:00 when
  enabled, preceded by an integrity check (`PRAGMA quick_check`);
  failures raise a notification.
- **Restore:** choose a backup in Settings → Backup & recovery. The file
  is validated, a **safety backup of the current database is created
  first**, then the database is swapped and the UI tells you to restart
  the application to reconnect to the restored database.

## Reports & exports

Dashboard (fleet counts by status, today's reservations/returns, overdue
rentals, monthly revenue/expenses/estimated profit, outstanding payments,
upcoming reservations, notifications, recent activity), Reports page
(payments received, rental revenue, expenses, net profit, outstanding
balances, rentals count, revenue by vehicle and by category, vehicle
utilization, maintenance expenses) with **CSV and XLSX export**, and
per-rental **invoice / rental agreement PDF** plus per-payment **receipt
PDF** downloads.

## Security

- Server binds to `127.0.0.1` only (desktop or `--server-only`); CORS is
  restricted to local origins, and WebView navigation is restricted to
  the app's own origin (no unrestricted JavaScript-to-Java bridge).
- Stateless HMAC bearer tokens (12 h sessions); passwords hashed with
  BCrypt (cost 12). The token secret is generated once and stored in
  the data directory's `config/` with owner-only permissions.
- Roles: `ADMINISTRATOR`, `MANAGER`, `EMPLOYEE`, `ACCOUNTANT` enforced on
  the backend (e.g. users/backup/settings-write = Administrator only,
  reports = Administrator/Manager/Accountant, vehicle edits =
  Administrator/Manager, front desk = Employee+).
- Important actions are written to the audit log (shown on the dashboard
  as recent activity). Uploaded documents are type/size-checked
  (PDF/JPG/PNG/WebP, ≤ 10 MB) and stored under the data directory only.

## Testing

```bash
cd backend && ./mvnw test        # 14 tests: pricing math, login/audit, vehicle +
                                 # customer CRUD, reservation pricing + double-booking,
                                 # rental start/payment/completion charges, invoice,
                                 # reports, backup + integrity
cd frontend && npm test          # Vitest unit tests (formatting, charts, badges)
```

## Project layout

```
backend/    Spring Boot + JavaFX desktop shell (fat jar, Flyway/SQLite)
frontend/   React + TypeScript + Vite + Tailwind (WebView-safe build)
scripts/    build-frontend.sh · build-backend.sh · package-app.sh (jpackage) · run-dev.sh
docs/       installation-and-recovery.md
packaging/  icons (png/ico/icns) · jpackage notes
```

Remaining work: the Windows/macOS installer builds, which must run on those
OSes via `scripts/package-app.sh`, and GUI tray/window tests that need a
display.
