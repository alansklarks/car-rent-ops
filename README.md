# Car Rental Desktop

A standalone desktop car rental management system: **Java 21 + Spring Boot**
backend (business logic, REST API, SQLite), **React + TypeScript** frontend
rendered in a **JavaFX WebView**, and a native **system-tray** interface —
no separately installed web server, Java runtime or browser required, and
it works completely offline. One Java process: JavaFX window + embedded
backend + database, with the UI served by the backend over `127.0.0.1` only.

See `docs/installation-and-recovery.md` for installation, upgrade and
recovery details, and `packaging/README.md` for the jpackage notes.

## Screenshots

The application in light and dark mode — every page and dialog, generated from a seeded demo
fleet (6 vehicles, 5 customers, active, completed and overdue rentals, reservations, payments,
expenses and maintenance) by `scripts/screenshots.mjs`. Click an image to enlarge it.

Regenerate them (requires the backend jar — build it with
`bash scripts/build-backend.sh --skip-tests` if `backend/target/car-rental-desktop.jar` is
missing):

```bash
npm install
npx playwright install chromium
npm run screenshots        # temporary backend + Vite dev server, writes docs/screenshots/
npm run screenshots -- --base-url http://127.0.0.1:5173   # capture an already running app instead
```

The script starts the packaged backend on port 18081 with a temporary scratch data directory
(seeded as above), drives the Vite dev server (with `VITE_BACKEND_URL` pinned to that backend)
with Playwright, and shuts everything down again. It verifies via `/api/health` that the backend
it reached is using the scratch database before seeding or capturing anything, so your real data
directory is never touched. Screenshots are written to `docs/screenshots/light` and
`docs/screenshots/dark`.

<details>
<summary><strong>Pages (18, light &amp; dark)</strong></summary>

| Page | Light | Dark |
| --- | --- | --- |
| Sign-in (login) page | [![Sign-in (login) page](docs/screenshots/light/login.png)](docs/screenshots/light/login.png) | [![Sign-in (login) page](docs/screenshots/dark/login.png)](docs/screenshots/dark/login.png) |
| Dashboard with fleet stats, revenue/expense charts, upcoming and overdue rentals | [![Dashboard with fleet stats, revenue/expense charts, upcoming and overdue rentals](docs/screenshots/light/dashboard.png)](docs/screenshots/light/dashboard.png) | [![Dashboard with fleet stats, revenue/expense charts, upcoming and overdue rentals](docs/screenshots/dark/dashboard.png)](docs/screenshots/dark/dashboard.png) |
| Vehicle fleet list with pricing, mileage and status | [![Vehicle fleet list with pricing, mileage and status](docs/screenshots/light/vehicles.png)](docs/screenshots/light/vehicles.png) | [![Vehicle fleet list with pricing, mileage and status](docs/screenshots/dark/vehicles.png)](docs/screenshots/dark/vehicles.png) |
| Customer list with driving licenses and rental totals | [![Customer list with driving licenses and rental totals](docs/screenshots/light/customers.png)](docs/screenshots/light/customers.png) | [![Customer list with driving licenses and rental totals](docs/screenshots/dark/customers.png)](docs/screenshots/dark/customers.png) |
| Reservations list with statuses and totals | [![Reservations list with statuses and totals](docs/screenshots/light/reservations.png)](docs/screenshots/light/reservations.png) | [![Reservations list with statuses and totals](docs/screenshots/dark/reservations.png)](docs/screenshots/dark/reservations.png) |
| New reservation form with backend price quote panel | [![New reservation form with backend price quote panel](docs/screenshots/light/reservation-new.png)](docs/screenshots/light/reservation-new.png) | [![New reservation form with backend price quote panel](docs/screenshots/dark/reservation-new.png)](docs/screenshots/dark/reservation-new.png) |
| Edit reservation form, pre-filled from a confirmed booking | [![Edit reservation form, pre-filled from a confirmed booking](docs/screenshots/light/reservation-edit.png)](docs/screenshots/light/reservation-edit.png) | [![Edit reservation form, pre-filled from a confirmed booking](docs/screenshots/dark/reservation-edit.png)](docs/screenshots/dark/reservation-edit.png) |
| Rentals list (active, completed and overdue) | [![Rentals list (active, completed and overdue)](docs/screenshots/light/rentals.png)](docs/screenshots/light/rentals.png) | [![Rentals list (active, completed and overdue)](docs/screenshots/dark/rentals.png)](docs/screenshots/dark/rentals.png) |
| Start rental form (reservation conversion or walk-in) | [![Start rental form (reservation conversion or walk-in)](docs/screenshots/light/rental-new.png)](docs/screenshots/light/rental-new.png) | [![Start rental form (reservation conversion or walk-in)](docs/screenshots/dark/rental-new.png)](docs/screenshots/dark/rental-new.png) |
| Reservation calendar (month view) | [![Reservation calendar (month view)](docs/screenshots/light/calendar.png)](docs/screenshots/light/calendar.png) | [![Reservation calendar (month view)](docs/screenshots/dark/calendar.png)](docs/screenshots/dark/calendar.png) |
| Payments list (rentals, deposits and refunds) | [![Payments list (rentals, deposits and refunds)](docs/screenshots/light/payments.png)](docs/screenshots/light/payments.png) | [![Payments list (rentals, deposits and refunds)](docs/screenshots/dark/payments.png)](docs/screenshots/dark/payments.png) |
| Expenses list | [![Expenses list](docs/screenshots/light/expenses.png)](docs/screenshots/light/expenses.png) | [![Expenses list](docs/screenshots/dark/expenses.png)](docs/screenshots/dark/expenses.png) |
| Maintenance records | [![Maintenance records](docs/screenshots/light/maintenance.png)](docs/screenshots/light/maintenance.png) | [![Maintenance records](docs/screenshots/dark/maintenance.png)](docs/screenshots/dark/maintenance.png) |
| Additional-services catalog (Maintenance tab) | [![Additional-services catalog (Maintenance tab)](docs/screenshots/light/maintenance-services.png)](docs/screenshots/light/maintenance-services.png) | [![Additional-services catalog (Maintenance tab)](docs/screenshots/dark/maintenance-services.png)](docs/screenshots/dark/maintenance-services.png) |
| Reports & analytics with revenue, expense and utilization charts | [![Reports & analytics with revenue, expense and utilization charts](docs/screenshots/light/reports.png)](docs/screenshots/light/reports.png) | [![Reports & analytics with revenue, expense and utilization charts](docs/screenshots/dark/reports.png)](docs/screenshots/dark/reports.png) |
| Notifications list | [![Notifications list](docs/screenshots/light/notifications.png)](docs/screenshots/light/notifications.png) | [![Notifications list](docs/screenshots/dark/notifications.png)](docs/screenshots/dark/notifications.png) |
| User accounts and roles | [![User accounts and roles](docs/screenshots/light/users.png)](docs/screenshots/light/users.png) | [![User accounts and roles](docs/screenshots/dark/users.png)](docs/screenshots/dark/users.png) |
| Settings: business profile, pricing defaults, backups and preferences | [![Settings: business profile, pricing defaults, backups and preferences](docs/screenshots/light/settings.png)](docs/screenshots/light/settings.png) | [![Settings: business profile, pricing defaults, backups and preferences](docs/screenshots/dark/settings.png)](docs/screenshots/dark/settings.png) |

</details>

<details>
<summary><strong>Dialogs (19, light &amp; dark)</strong></summary>

| Dialog | Light | Dark |
| --- | --- | --- |
| Add vehicle dialog | [![Add vehicle dialog](docs/screenshots/light/dialog-add-vehicle.png)](docs/screenshots/light/dialog-add-vehicle.png) | [![Add vehicle dialog](docs/screenshots/dark/dialog-add-vehicle.png)](docs/screenshots/dark/dialog-add-vehicle.png) |
| Vehicle detail dialog (details, photos, documents, rentals, maintenance and revenue tabs) | [![Vehicle detail dialog (details, photos, documents, rentals, maintenance and revenue tabs)](docs/screenshots/light/dialog-vehicle-detail.png)](docs/screenshots/light/dialog-vehicle-detail.png) | [![Vehicle detail dialog (details, photos, documents, rentals, maintenance and revenue tabs)](docs/screenshots/dark/dialog-vehicle-detail.png)](docs/screenshots/dark/dialog-vehicle-detail.png) |
| Archive vehicle confirmation | [![Archive vehicle confirmation](docs/screenshots/light/dialog-archive-vehicle.png)](docs/screenshots/light/dialog-archive-vehicle.png) | [![Archive vehicle confirmation](docs/screenshots/dark/dialog-archive-vehicle.png)](docs/screenshots/dark/dialog-archive-vehicle.png) |
| Add customer dialog | [![Add customer dialog](docs/screenshots/light/dialog-add-customer.png)](docs/screenshots/light/dialog-add-customer.png) | [![Add customer dialog](docs/screenshots/dark/dialog-add-customer.png)](docs/screenshots/dark/dialog-add-customer.png) |
| Customer detail dialog (profile, history and documents tabs) | [![Customer detail dialog (profile, history and documents tabs)](docs/screenshots/light/dialog-customer-detail.png)](docs/screenshots/light/dialog-customer-detail.png) | [![Customer detail dialog (profile, history and documents tabs)](docs/screenshots/dark/dialog-customer-detail.png)](docs/screenshots/dark/dialog-customer-detail.png) |
| Archive customer confirmation | [![Archive customer confirmation](docs/screenshots/light/dialog-archive-customer.png)](docs/screenshots/light/dialog-archive-customer.png) | [![Archive customer confirmation](docs/screenshots/dark/dialog-archive-customer.png)](docs/screenshots/dark/dialog-archive-customer.png) |
| Reservation detail dialog | [![Reservation detail dialog](docs/screenshots/light/dialog-reservation-detail.png)](docs/screenshots/light/dialog-reservation-detail.png) | [![Reservation detail dialog](docs/screenshots/dark/dialog-reservation-detail.png)](docs/screenshots/dark/dialog-reservation-detail.png) |
| Delete reservation confirmation | [![Delete reservation confirmation](docs/screenshots/light/dialog-delete-reservation.png)](docs/screenshots/light/dialog-delete-reservation.png) | [![Delete reservation confirmation](docs/screenshots/dark/dialog-delete-reservation.png)](docs/screenshots/dark/dialog-delete-reservation.png) |
| Rental detail dialog (handover, charges and payment history) | [![Rental detail dialog (handover, charges and payment history)](docs/screenshots/light/dialog-rental-detail.png)](docs/screenshots/light/dialog-rental-detail.png) | [![Rental detail dialog (handover, charges and payment history)](docs/screenshots/dark/dialog-rental-detail.png)](docs/screenshots/dark/dialog-rental-detail.png) |
| Complete rental / return dialog (mileage, fuel, damages and deposit applied) | [![Complete rental / return dialog (mileage, fuel, damages and deposit applied)](docs/screenshots/light/dialog-complete-rental.png)](docs/screenshots/light/dialog-complete-rental.png) | [![Complete rental / return dialog (mileage, fuel, damages and deposit applied)](docs/screenshots/dark/dialog-complete-rental.png)](docs/screenshots/dark/dialog-complete-rental.png) |
| Record payment dialog | [![Record payment dialog](docs/screenshots/light/dialog-record-payment.png)](docs/screenshots/light/dialog-record-payment.png) | [![Record payment dialog](docs/screenshots/dark/dialog-record-payment.png)](docs/screenshots/dark/dialog-record-payment.png) |
| Add expense dialog | [![Add expense dialog](docs/screenshots/light/dialog-add-expense.png)](docs/screenshots/light/dialog-add-expense.png) | [![Add expense dialog](docs/screenshots/dark/dialog-add-expense.png)](docs/screenshots/dark/dialog-add-expense.png) |
| Delete expense confirmation | [![Delete expense confirmation](docs/screenshots/light/dialog-delete-expense.png)](docs/screenshots/light/dialog-delete-expense.png) | [![Delete expense confirmation](docs/screenshots/dark/dialog-delete-expense.png)](docs/screenshots/dark/dialog-delete-expense.png) |
| Add maintenance record dialog | [![Add maintenance record dialog](docs/screenshots/light/dialog-add-maintenance.png)](docs/screenshots/light/dialog-add-maintenance.png) | [![Add maintenance record dialog](docs/screenshots/dark/dialog-add-maintenance.png)](docs/screenshots/dark/dialog-add-maintenance.png) |
| Complete maintenance dialog | [![Complete maintenance dialog](docs/screenshots/light/dialog-complete-maintenance.png)](docs/screenshots/light/dialog-complete-maintenance.png) | [![Complete maintenance dialog](docs/screenshots/dark/dialog-complete-maintenance.png)](docs/screenshots/dark/dialog-complete-maintenance.png) |
| Add service dialog (additional-services catalog) | [![Add service dialog (additional-services catalog)](docs/screenshots/light/dialog-add-service.png)](docs/screenshots/light/dialog-add-service.png) | [![Add service dialog (additional-services catalog)](docs/screenshots/dark/dialog-add-service.png)](docs/screenshots/dark/dialog-add-service.png) |
| Add user dialog | [![Add user dialog](docs/screenshots/light/dialog-add-user.png)](docs/screenshots/light/dialog-add-user.png) | [![Add user dialog](docs/screenshots/dark/dialog-add-user.png)](docs/screenshots/dark/dialog-add-user.png) |
| Delete user confirmation | [![Delete user confirmation](docs/screenshots/light/dialog-delete-user.png)](docs/screenshots/light/dialog-delete-user.png) | [![Delete user confirmation](docs/screenshots/dark/dialog-delete-user.png)](docs/screenshots/dark/dialog-delete-user.png) |
| Restore database confirmation (Settings, backup & recovery) | [![Restore database confirmation (Settings, backup & recovery)](docs/screenshots/light/dialog-restore-database.png)](docs/screenshots/light/dialog-restore-database.png) | [![Restore database confirmation (Settings, backup & recovery)](docs/screenshots/dark/dialog-restore-database.png)](docs/screenshots/dark/dialog-restore-database.png) |

</details>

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
scripts/    build-frontend.sh · build-backend.sh · package-app.sh (jpackage) · run-dev.sh · screenshots.mjs
docs/       installation-and-recovery.md · screenshots/ (light/dark PNGs generated by scripts/screenshots.mjs)
packaging/  icons (png/ico/icns) · jpackage notes
```

Remaining work: the Windows/macOS installer builds, which must run on those
OSes via `scripts/package-app.sh`, and GUI tray/window tests that need a
display.
