-- Car Rental Desktop - initial schema (SQLite)
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(255),
    email VARCHAR(255),
    role VARCHAR(255) NOT NULL,
    enabled BOOLEAN NOT NULL,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    phone VARCHAR(255),
    email VARCHAR(255),
    personal_id VARCHAR(255),
    date_of_birth DATE,
    address VARCHAR(1000),
    driving_license_number VARCHAR(255),
    driving_license_issue_date DATE,
    driving_license_expiration_date DATE,
    identity_document_path VARCHAR(255),
    driving_license_document_path VARCHAR(255),
    notes VARCHAR(2000),
    archived BOOLEAN NOT NULL,
    registration_date TIMESTAMP,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
CREATE INDEX idx_customer_name ON customers (first_name, last_name);
CREATE INDEX idx_customer_email ON customers (email);

CREATE TABLE customer_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    document_type VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    expiration_date DATE,
    notes VARCHAR(1000),
    created_at TIMESTAMP
);

CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_number VARCHAR(255) NOT NULL UNIQUE,
    vin VARCHAR(255),
    manufacturer VARCHAR(255) NOT NULL,
    model VARCHAR(255) NOT NULL,
    production_year INTEGER,
    category VARCHAR(255),
    color VARCHAR(255),
    fuel_type VARCHAR(255),
    transmission VARCHAR(255),
    seats INTEGER,
    mileage BIGINT,
    engine_capacity_cc INTEGER,
    purchase_date DATE,
    purchase_price DECIMAL(19,2),
    daily_rental_price DECIMAL(19,2) NOT NULL,
    weekly_rental_price DECIMAL(19,2),
    monthly_rental_price DECIMAL(19,2),
    description VARCHAR(2000),
    status VARCHAR(255) NOT NULL,
    archived BOOLEAN NOT NULL,
    registration_expiration_date DATE,
    insurance_expiration_date DATE,
    inspection_expiration_date DATE,
    next_maintenance_date DATE,
    next_maintenance_mileage BIGINT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
CREATE INDEX idx_vehicle_reg ON vehicles (registration_number);
CREATE INDEX idx_vehicle_status ON vehicles (status);

CREATE TABLE vehicle_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    file_path VARCHAR(255) NOT NULL,
    primary_image BOOLEAN NOT NULL,
    created_at TIMESTAMP
);

CREATE TABLE vehicle_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    document_type VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    expiration_date DATE,
    notes VARCHAR(1000),
    created_at TIMESTAMP
);

CREATE TABLE services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL UNIQUE,
    description VARCHAR(1000),
    price DECIMAL(19,2) NOT NULL,
    active BOOLEAN NOT NULL,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

CREATE TABLE reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code VARCHAR(255) UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    pickup_at TIMESTAMP NOT NULL,
    return_at TIMESTAMP NOT NULL,
    pickup_location VARCHAR(255),
    return_location VARCHAR(255),
    status VARCHAR(255) NOT NULL,
    daily_price_snapshot DECIMAL(19,2),
    rental_amount DECIMAL(19,2),
    discount_amount DECIMAL(19,2),
    tax_rate_percent DECIMAL(19,2),
    tax_amount DECIMAL(19,2),
    services_total DECIMAL(19,2),
    deposit_amount DECIMAL(19,2),
    total_amount DECIMAL(19,2),
    notes VARCHAR(2000),
    created_by VARCHAR(255),
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
CREATE INDEX idx_res_vehicle_dates ON reservations (vehicle_id, pickup_at, return_at);
CREATE INDEX idx_res_status ON reservations (status);

CREATE TABLE reservation_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id INTEGER NOT NULL REFERENCES reservations(id),
    service_id INTEGER NOT NULL REFERENCES services(id),
    price_snapshot DECIMAL(19,2),
    quantity INTEGER
);

CREATE TABLE rentals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code VARCHAR(255) UNIQUE,
    reservation_id INTEGER REFERENCES reservations(id),
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    start_at TIMESTAMP NOT NULL,
    planned_return_at TIMESTAMP NOT NULL,
    actual_return_at TIMESTAMP,
    status VARCHAR(255) NOT NULL,
    start_mileage BIGINT,
    return_mileage BIGINT,
    start_fuel_level_percent INTEGER,
    return_fuel_level_percent INTEGER,
    pickup_condition VARCHAR(2000),
    return_condition VARCHAR(2000),
    pickup_photo_paths VARCHAR(255),
    return_photo_paths VARCHAR(255),
    agreement_path VARCHAR(255),
    signature_path VARCHAR(255),
    base_amount DECIMAL(19,2),
    discount_amount DECIMAL(19,2),
    tax_rate_percent DECIMAL(19,2),
    tax_amount DECIMAL(19,2),
    services_total DECIMAL(19,2),
    late_fee DECIMAL(19,2),
    mileage_fee DECIMAL(19,2),
    fuel_fee DECIMAL(19,2),
    damage_fee DECIMAL(19,2),
    additional_fee DECIMAL(19,2),
    deposit_amount DECIMAL(19,2),
    deposit_applied DECIMAL(19,2),
    total_amount DECIMAL(19,2),
    amount_paid DECIMAL(19,2),
    outstanding_balance DECIMAL(19,2),
    notes VARCHAR(2000),
    created_by VARCHAR(255),
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
CREATE INDEX idx_rental_vehicle_dates ON rentals (vehicle_id, start_at, planned_return_at);
CREATE INDEX idx_rental_status ON rentals (status);

CREATE TABLE rental_inspections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rental_id INTEGER NOT NULL REFERENCES rentals(id),
    inspection_type VARCHAR(255) NOT NULL,
    mileage BIGINT,
    fuel_level_percent INTEGER,
    condition_notes VARCHAR(2000),
    photo_paths VARCHAR(2000),
    damages VARCHAR(2000),
    recorded_at TIMESTAMP,
    recorded_by VARCHAR(255)
);

CREATE TABLE rental_damages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rental_id INTEGER NOT NULL REFERENCES rentals(id),
    description VARCHAR(2000),
    cost DECIMAL(19,2),
    created_at TIMESTAMP
);

CREATE TABLE payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rental_id INTEGER REFERENCES rentals(id),
    reservation_id INTEGER REFERENCES reservations(id),
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    amount DECIMAL(19,2) NOT NULL,
    method VARCHAR(255) NOT NULL,
    type VARCHAR(255) NOT NULL,
    reference VARCHAR(255),
    notes VARCHAR(1000),
    paid_at TIMESTAMP NOT NULL,
    recorded_by VARCHAR(255),
    created_at TIMESTAMP
);

CREATE TABLE invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number VARCHAR(255) NOT NULL UNIQUE,
    rental_id INTEGER REFERENCES rentals(id),
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    issue_date DATE,
    due_date DATE,
    subtotal DECIMAL(19,2),
    tax_amount DECIMAL(19,2),
    discount_amount DECIMAL(19,2),
    total DECIMAL(19,2),
    status VARCHAR(255) NOT NULL,
    file_path VARCHAR(255),
    created_at TIMESTAMP
);

CREATE TABLE expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category VARCHAR(255) NOT NULL,
    description VARCHAR(2000),
    amount DECIMAL(19,2) NOT NULL,
    incurred_at TIMESTAMP NOT NULL,
    vehicle_id INTEGER REFERENCES vehicles(id),
    vendor VARCHAR(255),
    notes VARCHAR(2000),
    created_by VARCHAR(255),
    created_at TIMESTAMP
);

CREATE TABLE maintenance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    maintenance_type VARCHAR(255) NOT NULL,
    description VARCHAR(2000),
    service_provider VARCHAR(255),
    cost DECIMAL(19,2),
    performed_date DATE,
    mileage BIGINT,
    next_maintenance_date DATE,
    next_maintenance_mileage BIGINT,
    status VARCHAR(255) NOT NULL,
    notes VARCHAR(2000),
    created_at TIMESTAMP
);

CREATE TABLE notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message VARCHAR(2000),
    entity_type VARCHAR(255),
    entity_id BIGINT,
    read_flag BOOLEAN NOT NULL,
    created_at TIMESTAMP
);

CREATE TABLE settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value VARCHAR(4000)
);

CREATE TABLE audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(255),
    action VARCHAR(255) NOT NULL,
    entity_type VARCHAR(255),
    entity_id BIGINT,
    details VARCHAR(4000),
    created_at TIMESTAMP
);
