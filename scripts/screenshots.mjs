#!/usr/bin/env node
/**
 * Capture README screenshots of every page and dialog in light and dark mode.
 *
 * Usage (from the repository root):
 *
 *   npm install
 *   npx playwright install chromium
 *   npm run screenshots
 *
 * By default the script starts a throw-away backend (temporary data directory,
 * seeded demo fleet) and the Vite dev server, captures everything and shuts the
 * servers down again. To reuse an already running instance instead:
 *
 *   npm run screenshots -- --base-url http://127.0.0.1:5173
 *
 * Options:
 *   --base-url <url>   Capture an already running frontend (default: start one)
 *   --out <dir>        Output directory (default: docs/screenshots)
 *   --no-seed          Do not create demo data (useful with --base-url)
 *   --headed           Show the browser while capturing
 *   --help             Show this help
 *
 * Screenshots are written to <out>/light and <out>/dark as PNG files.
 * Mirrors hotel-ops' screenshots.mjs, adapted to this app's API
 * (/api/... without a version prefix), auth storage (cr_token/cr_user/
 * cr_theme) and routes/dialogs.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIEWPORT_WIDTH = 1440;
const THEMES = ['light', 'dark'];

function usage() {
  console.log(`Capture README screenshots (light + dark).

Usage: npm run screenshots [-- options]

  --base-url <url>   Use an already running frontend (e.g. http://127.0.0.1:5173)
  --out <dir>        Output directory (default: docs/screenshots)
  --no-seed          Do not create demo data
  --headed           Run the browser with a visible window
  --help             Show this help

Without --base-url the script starts a temporary backend on port 18081
(using backend/target/car-rental-desktop.jar, a scratch data directory and
seeded demo data) plus the Vite dev server on port 5173.`);
}

function parseArgs(argv) {
  const args = { out: path.join(ROOT, 'docs', 'screenshots'), seed: true, headed: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--no-seed') args.seed = false;
    else if (arg === '--headed') args.headed = true;
    else if (arg === '--base-url') args.baseUrl = argv[++i];
    else if (arg === '--out') args.out = path.resolve(ROOT, argv[++i]);
    else throw new Error(`Unknown option: ${arg}`);
  }
  args.out = path.resolve(ROOT, args.out);
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHttp(url, timeoutMs = 90_000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${url}: ${lastError?.message ?? 'no response'}`);
}

function startProcess(label, command, commandArgs, options) {
  const child = spawn(command, commandArgs, {
    ...options,
    // Put each server in its own process group so cleanup can stop the
    // whole tree (npm -> vite, java) instead of leaving orphans behind.
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const log = fs.createWriteStream(path.join(options.logDir, `${label}.log`));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  child.on('exit', (code) => {
    if (code !== 0 && code !== null && code !== 143 && code !== 137) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });
  return child;
}

function stopProcess(child) {
  if (!child || child.exitCode != null) return;
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, 'SIGTERM');
    else child.kill('SIGTERM');
  } catch {
    try { child.kill('SIGTERM'); } catch { /* already gone */ }
  }
}

async function backendResponds() {
  try {
    const res = await fetch('http://127.0.0.1:18081/api/health', { signal: AbortSignal.timeout(2000) });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function startServices() {
  // Refuse to run if something already serves 18081: we must never seed or
  // capture from an instance we did not start for this run.
  if (await backendResponds()) {
    throw new Error(
      'Port 18081 is already serving a Car Rental backend.\n' +
      'Stop that instance first, or capture from it explicitly with:\n' +
      '  npm run screenshots -- --base-url http://127.0.0.1:5173',
    );
  }
  const jar = path.join(ROOT, 'backend', 'target', 'car-rental-desktop.jar');
  if (!fs.existsSync(jar)) {
    throw new Error(
      `Backend jar not found at ${path.relative(ROOT, jar)}.\n` +
      'Build it first: bash scripts/build-backend.sh --skip-tests\n' +
      'Or point the script at a running app with: npm run screenshots -- --base-url http://127.0.0.1:5173',
    );
  }
  if (!fs.existsSync(path.join(ROOT, 'frontend', 'node_modules'))) {
    throw new Error('frontend/node_modules is missing. Run: (cd frontend && npm install)');
  }

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'car-screenshots-'));
  const logDir = path.join(dataDir, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  console.log(`Scratch data directory: ${dataDir}`);

  let backend;
  let frontend;
  const cleanup = () => {
    stopProcess(frontend);
    stopProcess(backend);
  };
  process.once('exit', cleanup);
  process.once('SIGINT', () => { cleanup(); process.exit(130); });
  process.once('SIGTERM', () => { cleanup(); process.exit(143); });

  backend = startProcess(
    'backend',
    'java',
    ['-jar', jar, '--server-only'],
    {
      cwd: ROOT,
      logDir,
      env: { ...process.env, CARRENTAL_SERVER_PORT: '18081', CARRENTAL_DATA_DIR: dataDir },
    },
  );
  await waitForHttp('http://127.0.0.1:18081/api/health');

  frontend = startProcess(
    'vite',
    'npm',
    ['run', 'dev', '--', '--port', '5173', '--strictPort'],
    {
      cwd: path.join(ROOT, 'frontend'),
      logDir,
      // Pin the API proxy to the scratch backend above. Both vite.config.js
      // and vite.config.ts honour VITE_BACKEND_URL; without this, Vite would
      // proxy to the default port (18080) where a user's already-running
      // desktop app may be serving the real database.
      env: { ...process.env, VITE_BACKEND_URL: 'http://127.0.0.1:18081' },
    },
  );
  await waitForHttp('http://127.0.0.1:5173/');

  // Belt-and-braces: /api/health reports the database path. Only proceed
  // (in particular: only seed!) when it is inside our scratch data directory.
  const health = await (await fetch('http://127.0.0.1:5173/api/health')).json();
  if (!health.database || !path.resolve(health.database).startsWith(path.resolve(dataDir))) {
    throw new Error(
      `Refusing to continue: the backend reachable via Vite is using database "${health.database}", ` +
      `which is outside the scratch data directory ${dataDir}.`,
    );
  }

  return {
    baseUrl: 'http://127.0.0.1:5173',
    dataDir,
    cleanup,
  };
}

// ---------------------------------------------------------------------------
// API helpers + demo data
// ---------------------------------------------------------------------------

function createApi(baseUrl) {
  let token;
  async function request(method, apiPath, body) {
    const res = await fetch(`${baseUrl}/api${apiPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      throw new Error(`${method} ${apiPath} failed (${res.status}): ${data?.message ?? data?.error?.message ?? text}`);
    }
    return data;
  }
  return {
    async login(username = 'admin', password = 'admin123') {
      const session = await request('POST', '/auth/login', { username, password });
      token = session.token;
      return session;
    },
    get: (apiPath) => request('GET', apiPath),
    post: (apiPath, body = {}) => request('POST', apiPath, body),
    put: (apiPath, body = {}) => request('PUT', apiPath, body),
  };
}

const pad2 = (n) => String(n).padStart(2, '0');

// Local (not UTC) YYYY-MM-DD offset from today, so screenshots regenerated
// on any date always show rentals straddling "today".
function dayISO(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

// Local YYYY-MM-DDTHH:mm:ss ISO LocalDateTime (backend parses naive values).
function atISO(offsetDays = 0, hour = 10, minute = 0) {
  return `${dayISO(offsetDays)}T${pad2(hour)}:${pad2(minute)}:00`;
}

const round2 = (value) => Math.round(Number(value) * 100) / 100;

async function seedDemoData(api) {
  // Business profile + a tax rate so pricing snapshots show a tax line.
  await api.put('/settings', {
    business_name: 'Sunrise Car Rental',
    business_address: '248 Harbor Boulevard, Miami, FL 33132',
    business_phone: '+1 305 555 0142',
    business_email: 'hello@sunrise-carrental.example',
    currency: 'USD',
    default_tax_rate_percent: '12',
  });

  const services = await api.get('/maintenance/services/active');
  const serviceId = (name) => {
    const found = services.find((s) => s.name === name);
    if (!found) throw new Error(`Seeded additional service not found: ${name}`);
    return found.id;
  };

  const vehicle = (body) => api.post('/vehicles', body);
  const corolla = await vehicle({
    registrationNumber: 'ABC-123', vin: '1HGCM82633A004352', manufacturer: 'Toyota', model: 'Corolla',
    productionYear: 2022, category: 'SEDAN', color: 'White', fuelType: 'PETROL',
    transmission: 'AUTOMATIC', seats: 5, mileage: 48250, engineCapacityCc: 1800,
    purchaseDate: '2022-03-14', purchasePrice: 18500,
    dailyRentalPrice: 45, weeklyRentalPrice: 270, monthlyRentalPrice: 950,
    description: 'Reliable sedan with reversing camera and cruise control.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(180), insuranceExpirationDate: dayISO(140),
    inspectionExpirationDate: dayISO(90), nextMaintenanceDate: dayISO(150),
    nextMaintenanceMileage: 52000,
  });
  const golf = await vehicle({
    registrationNumber: 'XYZ-789', vin: 'WVWZZZAUZPF000274', manufacturer: 'Volkswagen', model: 'Golf',
    productionYear: 2021, category: 'COMPACT', color: 'Silver', fuelType: 'PETROL',
    transmission: 'AUTOMATIC', seats: 5, mileage: 63120, engineCapacityCc: 1400,
    purchaseDate: '2021-06-02', purchasePrice: 16200,
    dailyRentalPrice: 38, weeklyRentalPrice: 228, monthlyRentalPrice: 780,
    description: 'Compact hatchback, ideal for city trips.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(240), insuranceExpirationDate: dayISO(200),
    inspectionExpirationDate: dayISO(75), nextMaintenanceDate: dayISO(170),
    nextMaintenanceMileage: 75000,
  });
  const bmw = await vehicle({
    registrationNumber: 'MNO-456', vin: 'WBA5R1C53KAE12358', manufacturer: 'BMW', model: '3 Series',
    productionYear: 2023, category: 'SEDAN', color: 'Black', fuelType: 'DIESEL',
    transmission: 'AUTOMATIC', seats: 5, mileage: 21980, engineCapacityCc: 2000,
    purchaseDate: '2023-01-20', purchasePrice: 38900,
    dailyRentalPrice: 72, weeklyRentalPrice: 430, monthlyRentalPrice: 1450,
    description: 'Executive diesel sedan with parking assistant.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(320), insuranceExpirationDate: dayISO(45),
    inspectionExpirationDate: dayISO(210), nextMaintenanceDate: dayISO(120),
    nextMaintenanceMileage: 40000,
  });
  const transit = await vehicle({
    registrationNumber: 'VAN-204', vin: 'WF0YXXTTGYJR58231', manufacturer: 'Ford', model: 'Transit',
    productionYear: 2020, category: 'VAN', color: 'White', fuelType: 'DIESEL',
    transmission: 'MANUAL', seats: 3, mileage: 98400, engineCapacityCc: 2100,
    purchaseDate: '2020-09-08', purchasePrice: 24000,
    dailyRentalPrice: 65, weeklyRentalPrice: 390, monthlyRentalPrice: 1300,
    description: 'Large cargo van with loading ramp.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(110), insuranceExpirationDate: dayISO(260),
    inspectionExpirationDate: dayISO(60), nextMaintenanceDate: dayISO(40),
    nextMaintenanceMileage: 105000,
  });
  const model3 = await vehicle({
    registrationNumber: 'EV-2024', vin: '5YJ3E1EA7PF662190', manufacturer: 'Tesla', model: 'Model 3',
    productionYear: 2023, category: 'ELECTRIC', color: 'Pearl White', fuelType: 'ELECTRIC',
    transmission: 'AUTOMATIC', seats: 5, mileage: 15830, engineCapacityCc: null,
    purchaseDate: '2023-05-11', purchasePrice: 42500,
    dailyRentalPrice: 89, weeklyRentalPrice: 530, monthlyRentalPrice: 1800,
    description: 'Electric sedan, Autopilot included. Charging cable on board.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(410), insuranceExpirationDate: dayISO(300),
    inspectionExpirationDate: dayISO(280), nextMaintenanceDate: dayISO(200),
    nextMaintenanceMileage: 30000,
  });
  const octavia = await vehicle({
    registrationNumber: 'SKD-318', vin: 'TMBAJ7NE5L0148725', manufacturer: 'Skoda', model: 'Octavia',
    productionYear: 2019, category: 'SEDAN', color: 'Blue', fuelType: 'PETROL',
    transmission: 'MANUAL', seats: 5, mileage: 112450, engineCapacityCc: 1600,
    purchaseDate: '2019-11-25', purchasePrice: 13800,
    dailyRentalPrice: 34, weeklyRentalPrice: 200, monthlyRentalPrice: 680,
    description: 'Budget sedan currently in the workshop.',
    status: 'AVAILABLE',
    registrationExpirationDate: dayISO(95), insuranceExpirationDate: dayISO(130),
    inspectionExpirationDate: dayISO(35), nextMaintenanceDate: dayISO(6),
    nextMaintenanceMileage: 115000,
  });
  await api.post(`/vehicles/${octavia.id}/status`, { status: 'UNDER_MAINTENANCE' });

  const customer = (body) => api.post('/customers', body);
  const aliceC = await customer({
    firstName: 'Alice', lastName: 'Johnson', phone: '+1 202 555 0147',
    email: 'alice.johnson@example.com', personalId: 'PID-1001', dateOfBirth: '1988-04-12',
    address: '1200 Ocean Drive, Miami, FL',
    drivingLicenseNumber: 'LIC-A1001', drivingLicenseIssueDate: '2015-05-01',
    drivingLicenseExpirationDate: dayISO(730),
    notes: 'Prefers a quiet car. Child seat usually needed.',
  });
  const bobC = await customer({
    firstName: 'Bob', lastName: 'Smith', phone: '+44 20 7946 0182',
    email: 'bob.smith@example.com', personalId: 'PID-2002', dateOfBirth: '1975-11-02',
    address: '48 Baker Street, London',
    drivingLicenseNumber: 'LIC-B2202', drivingLicenseIssueDate: '2008-03-19',
    drivingLicenseExpirationDate: dayISO(400),
    notes: 'Corporate account. Airport pickups.',
  });
  const mariaC = await customer({
    firstName: 'Maria', lastName: 'Garcia', phone: '+34 612 345 678',
    email: 'maria.garcia@example.com', personalId: 'PID-3003', dateOfBirth: '1992-07-23',
    address: '210 Harbor Street, Miami, FL',
    drivingLicenseNumber: 'LIC-M3303', drivingLicenseIssueDate: '2018-08-14',
    drivingLicenseExpirationDate: dayISO(900),
    notes: 'Travelling with a child seat and airport delivery.',
  });
  const kenjiC = await customer({
    firstName: 'Kenji', lastName: 'Watanabe', phone: '+81 3 5555 0199',
    email: 'kenji.watanabe@example.com', personalId: 'PID-4004', dateOfBirth: '1980-01-15',
    address: '2-1 Marunouchi, Miami, FL',
    drivingLicenseNumber: 'LIC-K4404', drivingLicenseIssueDate: '2012-01-30',
    drivingLicenseExpirationDate: dayISO(600),
    notes: 'Moving house — needs the large van.',
  });
  const oliviaC = await customer({
    firstName: 'Olivia', lastName: 'Brown', phone: '+61 2 5550 1234',
    email: 'olivia.brown@example.com', personalId: 'PID-5005', dateOfBirth: '1995-09-30',
    address: '25 Harbour Street, Miami, FL',
    drivingLicenseNumber: 'LIC-O5505', drivingLicenseIssueDate: '2016-09-09',
    drivingLicenseExpirationDate: dayISO(25),
    notes: 'License renewal due soon — reminder sent.',
  });

  const reservation = (body) => api.post('/reservations', body);
  const confirm = (id) => api.post(`/reservations/${id}/status`, { status: 'CONFIRMED' });
  const base = { discountAmount: null, discountPercent: null, taxRatePercent: null, weekendSurchargePercent: null, customDailyPrice: null, depositOverride: null };

  // Bob: completed rental in the past (invoice + damage charge history).
  const bobRes = await reservation({
    ...base, customerId: bobC.id, vehicleId: corolla.id,
    pickupAt: atISO(-8, 10), returnAt: atISO(-5, 10),
    pickupLocation: 'Miami Airport', returnLocation: 'Downtown office',
    notes: 'Airport pickup at arrivals; return to downtown office.',
    services: [{ serviceId: serviceId('Additional driver'), quantity: 1 }],
  });
  await confirm(bobRes.id);

  // Alice: in-house right now (active rental).
  const aliceRes = await reservation({
    ...base, customerId: aliceC.id, vehicleId: golf.id,
    pickupAt: atISO(-1, 10), returnAt: atISO(2, 10),
    pickupLocation: 'Downtown office', returnLocation: 'Downtown office',
    notes: 'Returning with a child seat fitted.',
    services: [{ serviceId: serviceId('Child seat'), quantity: 1 }],
  });
  await confirm(aliceRes.id);

  // Maria: upcoming confirmed booking (reservation detail / edit captures).
  const mariaRes = await reservation({
    ...base, customerId: mariaC.id, vehicleId: bmw.id,
    pickupAt: atISO(2, 10), returnAt: atISO(5, 10),
    pickupLocation: 'Downtown office', returnLocation: 'Miami Airport',
    notes: 'Airport delivery on return, child seat fitted at pickup.',
    services: [
      { serviceId: serviceId('Child seat'), quantity: 1 },
      { serviceId: serviceId('Airport delivery'), quantity: 1 },
    ],
  });
  await confirm(mariaRes.id);

  // Kenji: pending booking for the van.
  await reservation({
    ...base, customerId: kenjiC.id, vehicleId: transit.id,
    pickupAt: atISO(6, 9), returnAt: atISO(9, 9),
    pickupLocation: 'Downtown office', returnLocation: 'Downtown office',
    notes: 'Helping friends move house.',
    services: [],
  });

  // A cancelled booking for status variety in the reservations table.
  const cancelledRes = await reservation({
    ...base, customerId: oliviaC.id, vehicleId: transit.id,
    pickupAt: atISO(14, 10), returnAt: atISO(16, 10),
    pickupLocation: null, returnLocation: null,
    notes: 'Customer plans changed.',
    services: [],
  });
  await api.post(`/reservations/${cancelledRes.id}/status`, { status: 'CANCELLED' });

  // Bob's rental: start from the reservation, partial payment, then complete
  // with a damage line so invoices/charges show realistic totals.
  const emptyPricing = {
    discountAmount: null, discountPercent: null, taxRatePercent: null,
    customDailyPrice: null, depositOverride: null,
  };
  const bobRental = await api.post('/rentals', {
    ...emptyPricing,
    reservationId: bobRes.id, customerId: bobC.id, vehicleId: corolla.id,
    startAt: null, plannedReturnAt: atISO(-5, 10),
    startMileage: 48250, startFuelLevelPercent: 100,
    pickupCondition: 'Clean, no visible damage', pickupPhotoPaths: null,
    notes: 'Airport handover completed.', services: null,
  });
  await api.post('/payments', {
    rentalId: bobRental.id, reservationId: null, customerId: bobC.id,
    amount: round2(Number(bobRental.totalAmount) * 0.6),
    method: 'CREDIT_CARD', type: 'PARTIAL_PAYMENT', reference: 'VISA-4412',
    paidAt: atISO(-8, 11), notes: null,
  });
  await api.post(`/rentals/${bobRental.id}/complete`, {
    actualReturnAt: atISO(-5, 12), returnMileage: 48610, returnFuelLevelPercent: 88,
    returnCondition: 'Scratch on rear door', returnPhotoPaths: null,
    damages: [{ description: 'Scratch on rear door', cost: 120 }],
    additionalFee: 25, depositApplied: bobRental.depositAmount,
    lateFeePerDay: null, mileageFeePerKm: null, includedMileageKm: null,
    fuelPricePerPercent: null,
  });

  // Olivia books the Corolla next (created after Bob's return, so the
  // vehicle is free again) and has already paid in full.
  const oliviaRes = await reservation({
    ...base, customerId: oliviaC.id, vehicleId: corolla.id,
    pickupAt: atISO(1, 10), returnAt: atISO(4, 10),
    pickupLocation: 'Downtown office', returnLocation: 'Downtown office',
    notes: 'Anniversary trip — early pickup if possible.',
    services: [{ serviceId: serviceId('GPS navigation'), quantity: 1 }],
  });
  await confirm(oliviaRes.id);
  await api.post('/payments', {
    rentalId: null, reservationId: oliviaRes.id, customerId: oliviaC.id,
    amount: oliviaRes.totalAmount,
    method: 'BANK_TRANSFER', type: 'RENTAL_PAYMENT', reference: 'TRF-7788',
    paidAt: atISO(-1, 16), notes: 'Paid in full by bank transfer.',
  });

  // Alice's active rental + part payment.
  const aliceRental = await api.post('/rentals', {
    ...emptyPricing,
    reservationId: aliceRes.id, customerId: aliceC.id, vehicleId: golf.id,
    startAt: null, plannedReturnAt: atISO(2, 10),
    startMileage: 63120, startFuelLevelPercent: 80,
    pickupCondition: 'Good condition, fuel at 80%.', pickupPhotoPaths: null,
    notes: 'Child seat fitted before handover.', services: null,
  });
  await api.post('/payments', {
    rentalId: aliceRental.id, reservationId: null, customerId: aliceC.id,
    amount: round2(Number(aliceRental.totalAmount) * 0.5),
    method: 'CREDIT_CARD', type: 'RENTAL_PAYMENT', reference: 'MC-8821',
    paidAt: atISO(-1, 11), notes: null,
  });

  // Maria's deposit against her upcoming reservation.
  await api.post('/payments', {
    rentalId: null, reservationId: mariaRes.id, customerId: mariaC.id,
    amount: 100, method: 'CREDIT_CARD', type: 'DEPOSIT', reference: 'VISA-3307',
    paidAt: atISO(-1, 15), notes: 'Deposit received in advance.',
  });

  // Bob's overdue walk-in rental on the Tesla (planned return yesterday).
  const overdueRental = await api.post('/rentals', {
    ...emptyPricing,
    reservationId: null, customerId: bobC.id, vehicleId: model3.id,
    startAt: atISO(-3, 9), plannedReturnAt: atISO(-1, 9),
    startMileage: 15830, startFuelLevelPercent: 90,
    pickupCondition: 'Excellent condition', pickupPhotoPaths: null,
    notes: 'Customer called to extend — new return agreed by phone.',
    services: [],
  });
  await api.post('/payments', {
    rentalId: overdueRental.id, reservationId: null, customerId: bobC.id,
    amount: 100, method: 'CASH', type: 'DEPOSIT', reference: null,
    paidAt: atISO(-3, 10), notes: 'Cash deposit at handover.',
  });

  // Maintenance: a completed brake service (completion auto-creates the
  // matching expense), a scheduled tire change, and a completed oil change.
  const brakeBase = {
    vehicleId: corolla.id, maintenanceType: 'Brake service',
    description: 'Front brake pads and discs replaced.',
    serviceProvider: 'City Auto Workshop', cost: 180,
    performedDate: dayISO(-12), mileage: 47000,
    nextMaintenanceDate: dayISO(150), nextMaintenanceMileage: 52000,
    status: 'SCHEDULED', notes: 'Vehicle inspected after service.',
  };
  const brake = await api.post('/maintenance', brakeBase);
  await api.post(`/maintenance/${brake.id}/complete`, {
    ...brakeBase, performedDate: dayISO(-2), mileage: 48250, status: 'COMPLETED',
  });

  await api.post('/maintenance', {
    vehicleId: octavia.id, maintenanceType: 'Tire change',
    description: 'Fit winter tires and check wheel alignment.',
    serviceProvider: 'Autohaus Nord', cost: 95,
    performedDate: null, mileage: 112450,
    nextMaintenanceDate: dayISO(6), nextMaintenanceMileage: null,
    status: 'SCHEDULED', notes: 'Booked for Saturday morning.',
  });
  await api.post('/maintenance', {
    vehicleId: golf.id, maintenanceType: 'Oil change',
    description: 'Engine oil and filters replaced.',
    serviceProvider: 'City Auto Workshop', cost: 85,
    performedDate: dayISO(-10), mileage: 63120,
    nextMaintenanceDate: dayISO(170), nextMaintenanceMileage: 75000,
    status: 'COMPLETED', notes: null,
  });

  for (const expense of [
    {
      category: 'FUEL', description: 'Fuel top-up after airport handover',
      amount: 65.4, incurredAt: atISO(-4, 9), vehicleId: corolla.id,
      vendor: 'Harbor Fuel Station', notes: null,
    },
    {
      category: 'INSURANCE', description: 'Annual fully comprehensive insurance premium',
      amount: 340, incurredAt: atISO(-15, 9), vehicleId: bmw.id,
      vendor: 'SafeDrive Insurance', notes: null,
    },
    {
      category: 'REPAIR', description: 'Windshield chip repair',
      amount: 120, incurredAt: atISO(-12, 14), vehicleId: model3.id,
      vendor: 'GlassFix', notes: null,
    },
    {
      category: 'OPERATIONAL', description: 'Deep cleaning and detailing',
      amount: 49.99, incurredAt: atISO(-1, 12), vehicleId: null,
      vendor: 'CleanPro Detailing', notes: null,
    },
  ]) {
    await api.post('/expenses', expense);
  }

  for (const user of [
    { username: 'manager', password: 'Manager123!', displayName: 'Marta Manager', email: 'manager@example.com', role: 'MANAGER' },
    { username: 'receptionist', password: 'Reception123!', displayName: 'Ryan Receptionist', email: 'reception@example.com', role: 'EMPLOYEE' },
    { username: 'accountant', password: 'Account123!', displayName: 'Anna Accountant', email: 'accountant@example.com', role: 'ACCOUNTANT' },
  ]) {
    await api.post('/auth/users', user);
  }
}

async function ensureBackup(api) {
  const backups = await api.get('/backup');
  if (backups.length > 0) return backups[0].name;
  return (await api.post('/backup')).name;
}

// Resolve values the captures need (edit-reservation route) from whatever
// demo data is present, seeded or pre-existing.
async function lookupContext(api) {
  const reservations = await api.get('/reservations');
  const maria = reservations.find((r) => r.customerName === 'Maria Garcia' && r.status === 'CONFIRMED')
    || reservations.find((r) => r.customerName === 'Maria Garcia')
    || reservations[0];
  return {
    reservationEditPath: maria ? `/reservations/${maria.id}/edit` : '/reservations/new',
  };
}

// ---------------------------------------------------------------------------
// Screenshot definitions
// ---------------------------------------------------------------------------

const rowWith = (page, text) => page.locator('tbody tr').filter({ hasText: text }).first();

const PAGE_CAPTURES = [
  { name: 'login', path: '/login', waitFor: 'text=Sign in to manage your fleet' },
  { name: 'dashboard', path: '/dashboard', waitFor: 'text=Monthly revenue (payments received, last 12 months)', tall: true },
  { name: 'vehicles', path: '/vehicles', waitFor: 'text=Fleet, pricing and documents' },
  { name: 'customers', path: '/customers', waitFor: 'table tbody tr' },
  { name: 'reservations', path: '/reservations', waitFor: 'table tbody tr' },
  { name: 'reservation-new', path: '/reservations/new', waitFor: 'h1:text("New reservation")' },
  {
    name: 'reservation-edit',
    path: (ctx) => ctx.reservationEditPath,
    waitFor: 'text=All prices are calculated by the backend',
  },
  { name: 'rentals', path: '/rentals', waitFor: 'table tbody tr' },
  { name: 'rental-new', path: '/rentals/new', waitFor: 'h1:text("Start rental")' },
  {
    name: 'calendar',
    path: '/calendar',
    waitFor: 'text=Reservation calendar',
    tall: true,
    action: async (page) => {
      await page.locator('button').filter({ hasText: 'Maria Garcia' }).first().waitFor({ state: 'visible', timeout: 30_000 });
    },
  },
  { name: 'payments', path: '/payments', waitFor: 'table tbody tr' },
  { name: 'expenses', path: '/expenses', waitFor: 'table tbody tr' },
  { name: 'maintenance', path: '/maintenance', waitFor: 'text=Vehicle servicing, inspections' },
  {
    name: 'maintenance-services',
    path: '/maintenance',
    waitFor: 'text=Vehicle servicing, inspections',
    action: async (page) => {
      await page.getByRole('button', { name: 'Services catalog', exact: true }).click();
      await page.getByText('Child seat').first().waitFor({ state: 'visible', timeout: 30_000 });
    },
  },
  { name: 'reports', path: '/reports', waitFor: 'text=Monthly revenue (payments received)' },
  { name: 'notifications', path: '/notifications', waitFor: 'h1:text("Notifications")' },
  { name: 'users', path: '/users', waitFor: 'table tbody tr' },
  { name: 'settings', path: '/settings', waitFor: 'text=Business profile', tall: true },
];

const DIALOG_CAPTURES = [
  {
    name: 'dialog-add-vehicle',
    path: '/vehicles',
    action: async (page) => page.getByRole('button', { name: 'Add vehicle' }).click(),
  },
  {
    name: 'dialog-vehicle-detail',
    path: '/vehicles',
    action: async (page) => rowWith(page, 'ABC-123').getByRole('button', { name: 'View' }).click(),
  },
  {
    name: 'dialog-archive-vehicle',
    path: '/vehicles',
    action: async (page) => rowWith(page, 'ABC-123').getByRole('button', { name: 'Archive' }).click(),
  },
  {
    name: 'dialog-add-customer',
    path: '/customers',
    action: async (page) => page.getByRole('button', { name: 'Add customer' }).click(),
  },
  {
    name: 'dialog-customer-detail',
    path: '/customers',
    action: async (page) => rowWith(page, 'Alice Johnson').getByRole('button', { name: 'View' }).click(),
  },
  {
    name: 'dialog-archive-customer',
    path: '/customers',
    action: async (page) => rowWith(page, 'Olivia Brown').getByRole('button', { name: 'Archive' }).click(),
  },
  {
    name: 'dialog-reservation-detail',
    path: '/reservations',
    action: async (page) => rowWith(page, 'Maria Garcia').getByRole('button', { name: 'Details' }).click(),
  },
  {
    name: 'dialog-delete-reservation',
    path: '/reservations',
    action: async (page) => rowWith(page, 'Kenji Watanabe').getByRole('button', { name: 'Delete' }).click(),
  },
  {
    name: 'dialog-rental-detail',
    path: '/rentals',
    action: async (page) => rowWith(page, 'Alice Johnson').getByRole('button', { name: 'Details' }).click(),
  },
  {
    name: 'dialog-complete-rental',
    path: '/rentals',
    action: async (page) => {
      await rowWith(page, 'Alice Johnson').getByRole('button', { name: 'Details' }).click();
      await page.getByRole('button', { name: 'Complete rental (return)' }).click();
    },
  },
  {
    name: 'dialog-record-payment',
    path: '/payments',
    action: async (page) => page.getByRole('button', { name: 'Record payment' }).click(),
  },
  {
    name: 'dialog-add-expense',
    path: '/expenses',
    action: async (page) => page.getByRole('button', { name: 'Add expense' }).click(),
  },
  {
    name: 'dialog-delete-expense',
    path: '/expenses',
    action: async (page) => page.getByRole('button', { name: 'Delete' }).first().click(),
  },
  {
    name: 'dialog-add-maintenance',
    path: '/maintenance',
    action: async (page) => page.getByRole('button', { name: 'Add record' }).click(),
  },
  {
    name: 'dialog-complete-maintenance',
    path: '/maintenance',
    action: async (page) => rowWith(page, 'Tire change').getByRole('button', { name: 'Complete' }).click(),
  },
  {
    name: 'dialog-add-service',
    path: '/maintenance',
    action: async (page) => {
      await page.getByRole('button', { name: 'Services catalog', exact: true }).click();
      await page.getByRole('button', { name: 'Add service' }).click();
    },
  },
  {
    name: 'dialog-add-user',
    path: '/users',
    action: async (page) => page.getByRole('button', { name: 'Add user' }).click(),
  },
  {
    name: 'dialog-delete-user',
    path: '/users',
    action: async (page) => rowWith(page, 'receptionist').getByRole('button', { name: 'Delete' }).click(),
  },
  {
    name: 'dialog-restore-database',
    path: '/settings',
    backupFile: true,
    action: async (page, context) => {
      await page.getByRole('button', { name: 'Restore…' }).first().click();
      await page.getByRole('heading', { name: 'Restore database?' }).waitFor({ state: 'visible', timeout: 30_000 });
      void context.backupFile;
    },
  },
];

// ---------------------------------------------------------------------------
// Browser capture
// ---------------------------------------------------------------------------

async function applyTheme(page, theme) {
  await page.evaluate((value) => {
    localStorage.setItem('cr_theme', value);
    document.documentElement.classList.toggle('dark', value === 'dark');
  }, theme);
}

async function setViewportForPage(page, tall) {
  const contentHeight = await page.evaluate(() => {
    const main = document.querySelector('main');
    return main ? main.scrollHeight + main.getBoundingClientRect().top : document.documentElement.scrollHeight;
  });
  const height = Math.max(900, Math.min(tall ? 2200 : 1600, Math.ceil(contentHeight) + 24));
  await page.setViewportSize({ width: VIEWPORT_WIDTH, height });
  await page.waitForTimeout(400);
}

async function setViewportForDialog(page) {
  const panel = page.locator('[role="dialog"]:visible > div').last();
  const box = await panel.boundingBox();
  const height = Math.max(900, Math.min(1800, Math.ceil((box?.height ?? 900) + 96)));
  await page.setViewportSize({ width: VIEWPORT_WIDTH, height });
  await page.waitForTimeout(400);
}

async function capturePage(page, baseUrl, theme, outDir, capture, ctx) {
  const capturePath = typeof capture.path === 'function' ? capture.path(ctx) : capture.path;
  await page.setViewportSize({ width: VIEWPORT_WIDTH, height: 1000 });
  await page.goto(`${baseUrl}${capturePath}`, { waitUntil: 'networkidle' });
  await page.locator(capture.waitFor).first().waitFor({ state: 'visible', timeout: 30_000 });
  await applyTheme(page, theme);
  if (capture.action) await capture.action(page, ctx);
  await page.waitForTimeout(500);
  await setViewportForPage(page, capture.tall);
  await page.screenshot({ path: path.join(outDir, `${capture.name}.png`) });
}

async function captureDialog(page, baseUrl, theme, outDir, capture, ctx) {
  const capturePath = typeof capture.path === 'function' ? capture.path(ctx) : capture.path;
  await page.setViewportSize({ width: VIEWPORT_WIDTH, height: 1000 });
  await page.goto(`${baseUrl}${capturePath}`, { waitUntil: 'networkidle' });
  await applyTheme(page, theme);
  await page.waitForTimeout(400);
  await capture.action(page, ctx);
  await page.locator('[role="dialog"]:visible').last().waitFor({ state: 'visible', timeout: 30_000 });
  // Clicking a below-the-fold trigger (e.g. Settings -> Restore…) scrolls the
  // page; reset scroll so the dimmed background starts at the top again.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const main = document.querySelector('main');
    if (main) main.scrollTop = 0;
  });
  await page.waitForTimeout(300);
  await setViewportForDialog(page);
  await page.screenshot({ path: path.join(outDir, `${capture.name}.png`) });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { usage(); return; }

  let services;
  let baseUrl = args.baseUrl?.replace(/\/$/, '');
  if (!baseUrl) {
    services = await startServices();
    baseUrl = services.baseUrl;
  }

  try {
    const api = createApi(baseUrl);
    const session = await api.login();

    if (args.seed) {
      const existing = await api.get('/vehicles');
      if (existing.length > 0) {
        console.log(`Seed data already present (${existing.length} vehicles) — skipping seeding.`);
      } else {
        console.log('Seeding demo data…');
        await seedDemoData(api);
      }
    }
    const backupFile = await ensureBackup(api);
    const ctx = { ...(await lookupContext(api)), backupFile };

    for (const theme of THEMES) {
      fs.mkdirSync(path.join(args.out, theme), { recursive: true });
    }

    const browser = await chromium.launch({ headless: !args.headed });
    try {
      for (const theme of THEMES) {
        console.log(`\nCapturing ${theme} screenshots…`);
        const outDir = path.join(args.out, theme);
        const context = await browser.newContext({
          viewport: { width: VIEWPORT_WIDTH, height: 1000 },
          deviceScaleFactor: 1,
          reducedMotion: 'reduce',
          colorScheme: theme,
        });
        await context.addInitScript(({ auth, activeTheme }) => {
          localStorage.setItem('cr_token', auth.token);
          localStorage.setItem('cr_user', JSON.stringify(auth.user));
          localStorage.setItem('cr_theme', activeTheme);
          document.addEventListener('DOMContentLoaded', () => {
            const style = document.createElement('style');
            style.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;caret-color:transparent!important}';
            document.head.appendChild(style);
          });
        }, { auth: session, activeTheme: theme });

        try {
          const page = await context.newPage();
          for (const capture of PAGE_CAPTURES) {
            process.stdout.write(`  ${capture.name}… `);
            await capturePage(page, baseUrl, theme, outDir, capture, ctx);
            console.log('done');
          }
          for (const capture of DIALOG_CAPTURES) {
            process.stdout.write(`  ${capture.name}… `);
            await captureDialog(page, baseUrl, theme, outDir, capture, ctx);
            console.log('done');
          }
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }

    console.log(`\nScreenshots written to ${path.relative(ROOT, args.out)}`);
  } finally {
    services?.cleanup();
  }
}

main().then(() => {
  // The spawned servers' pipes can keep the event loop alive even after their
  // process groups have been stopped; exit explicitly once capture is done.
  process.exit(0);
}).catch((error) => {
  console.error(`\nScreenshot capture failed: ${error.stack ?? error.message}`);
  process.exit(1);
});
