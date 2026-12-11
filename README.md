# Car Rental Desktop

A standalone, fully offline desktop application for managing a car rental
business: **one Java process** containing a JavaFX window (WebView), an
embedded Spring Boot backend, and a SQLite database. The React/TypeScript
UI runs inside the JavaFX WebView and talks to the backend over
`http://127.0.0.1` only.

## Features

- Dashboard: fleet counts, today’s reservations/returns, overdue rentals,
  monthly revenue/expenses/profit, outstanding payments, notifications,
  recent activity, and SVG charts (revenue, expenses, category mix,
  utilization).
- Vehicles: full CRUD, pricing (daily/weekly/monthly), status workflow,
  photos and documents (registration/insurance/inspection) with expiry
  tracking, rental/maintenance/revenue history.
- Customers: profiles, driving-license tracking, identity/license document
  uploads, full history (reservations, rentals, payments, damages, balances).
- Reservations: backend price quotes (cheapest week/month decomposition,
  weekend surcharge, discounts, tax, deposit, additional services),
  double-booking prevention, calendar (day/week/month), status workflow.
- Rentals: start from a reservation or walk-in, license/availability
  verification, handover mileage/fuel/condition/photos, extensions,
  inspections, and completion with late/mileage/fuel/damage charges,
  deposit application, and PDF invoice/rental agreement.
- Payments, deposits, refunds, receipts (PDF); expenses; maintenance
  records + services catalog; reports with CSV/XLSX export.
- Multi-user accounts with roles (Administrator, Manager, Employee,
  Accountant), bcrypt passwords, signed session tokens (12 h), audit log.
- System tray (open, shortcuts to new reservation/rental, backup, exit),
  minimize-to-tray, single-instance lock, scheduled daily checks
  (returns, overdue, document/maintenance expiries) and automatic backups.
- Database backup/restore with integrity checks and safety backups.

## Quick start

### Prerequisites

- JDK 21+ (`java -version`), Maven 3.9+, Node 18+ (for building only —
  end users of the packaged app need none of these).

### Build and run (production jar)

```bash
scripts/build-frontend.sh   # React build -> backend static resources
scripts/build-backend.sh    # Maven package (runs tests) -> fat jar
java -jar backend/target/car-rental-desktop.jar
```

The JavaFX window opens automatically. First launch creates the data
directory, initializes the SQLite schema (Flyway), seeds additional
services, and creates the default administrator:

- username `admin`, password `admin123` — unless you set
  `CARRENTAL_ADMIN_PASSWORD` before first launch. **Change it in
  Settings → Your password immediately after signing in.**

### Headless / server mode (no window)

```bash
java -jar backend/target/car-rental-desktop.jar --server --server.port=18080
# then open http://127.0.0.1:18080 in a browser
```

### Development mode

```bash
scripts/run-dev.sh   # backend on 127.0.0.1:18080 + Vite dev server on :5173 (API proxied)
```

### Native installer / app image

See [`packaging/README.md`](packaging/README.md). Short version:

```bash
scripts/package-application.sh            # app-image (no extra tooling)
scripts/package-application.sh deb        # Linux .deb (needs dpkg-deb)
```

## Configuration

| Variable / property | Meaning |
|---|---|
| `CARRENTAL_DATA_DIR` / `-Dcarrental.data-dir` | Application data directory (default: per-user OS dir, below) |
| `CARRENTAL_DB_PATH` / `-Dcarrental.db-path` | Explicit SQLite file path |
| `CARRENTAL_PORT` / `-Dcarrental.port` | Backend port (default: preferred 18080, else a free port) |
| `CARRENTAL_ADMIN_PASSWORD` / `-Dcarrental.admin-password` | Initial admin password (first launch only) |
| `CARRENTAL_HEADLESS=true` | Run without the JavaFX window |
| `CARRENTAL_DEBUG=true` | WebView debugging aids (development only) |

Business settings (name, currency, tax/deposit/late-fee defaults, invoice
prefix, backup retention, tray behavior, theme) live in
**Settings** in the UI and are stored in the database.

## Data locations

Data is stored **outside** the installation directory, so upgrades never
lose business data:

- Linux: `$XDG_DATA_HOME/car-rental-ops` or `~/.local/share/car-rental-ops`
- macOS: `~/Library/Application Support/CarRental`
- Windows: `%APPDATA%/CarRental`

Layout: `database/car-rental.db`, `backups/`, `documents/`,
`invoices/<year>/`, `logs/`, `config/` (instance lock + token secret).

## Architecture

```
JavaFX Stage ─ WebView ─ React SPA ──HTTP──▶ Spring Boot (same JVM, 127.0.0.1)
                                                │ REST /api/**, JWT auth
                                                ▼
                                             SQLite (WAL, Flyway V1)
Desktop: AWT SystemTray, single-instance lock, scheduled tasks, backups
```

- `backend/` — Spring Boot 3.5 / Java 21, Spring Data JPA + SQLite dialect,
  Flyway, springdoc OpenAPI (`/api/docs`), OpenPDF invoices, POI Excel export.
- `frontend/` — React 18 + TypeScript + Vite + Tailwind. The build targets
  ES2015/Safari 15 and avoids modern CSS so it runs in the JavaFX WebView
  WebKit engine. Charts are dependency-free SVG.
- `scripts/` — frontend/backend builds, dev runner, jpackage packaging.
- `packaging/` — icons and jpackage notes.

All money math (quotes, late/mileage/fuel fees, balances) is done by the
backend (`PricingService`); the UI never trusts client-side totals.

## Tests

```bash
mvn -f backend/pom.xml test        # pricing unit tests + full business-workflow integration test
npm --prefix frontend test         # Vitest (format utils, charts, badges)
npm --prefix frontend run build    # typecheck + production build
```

## Backup & recovery

Use **Settings → Backup & recovery** (administrators): create a backup,
check integrity (`PRAGMA quick_check`), or restore. Restores validate the
file, take a safety backup first, and ask you to restart the app. Daily
automatic backups (02:00) are on by default; failures create a
notification. Details: [`docs/installation-and-recovery.md`](docs/installation-and-recovery.md).

## Troubleshooting

- **“Another instance is already running”** — a second launch detected the
  single-instance lock; use the running instance (check the tray).
- **Port busy** — the app prefers 18080 and otherwise picks a free local
  port automatically; set `CARRENTAL_PORT` to pin one.
- **WebView shows a blank page** — the UI is served by the embedded
  backend; reload from the window. In dev, make sure `scripts/run-dev.sh`
  (or the backend) is running and Vite proxies `/api` to 18080.
- **No tray icon (Linux)** — some desktop environments lack an app
  indicator; the window close button then asks before exiting instead.
- **Forgot the admin password** — stop the app, set
  `CARRENTAL_ADMIN_PASSWORD` only works on first launch; instead restore
  from a backup or re-create the data dir (last resort, loses data).
  Administrators can reset other users’ passwords under **Users**.

## License

Internal/business use. See repository history for provenance.
