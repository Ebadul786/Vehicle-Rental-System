-- DRIVEHAUS Vehicle Rental Management System
-- SQLite schema aligned with the supplied Level 0, Level 1 and Level 2 DFD.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name       TEXT NOT NULL CHECK (length(trim(full_name)) BETWEEN 2 AND 100),
    email           TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (instr(email, '@') > 1),
    phone           TEXT UNIQUE,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    account_status  TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'inactive', 'suspended')),
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_name        TEXT NOT NULL CHECK (length(trim(vehicle_name)) BETWEEN 2 AND 100),
    brand               TEXT NOT NULL CHECK (length(trim(brand)) BETWEEN 1 AND 60),
    model               TEXT NOT NULL CHECK (length(trim(model)) BETWEEN 1 AND 60),
    registration_number TEXT NOT NULL COLLATE NOCASE UNIQUE,
    category            TEXT NOT NULL CHECK (category IN ('Luxury Cars', 'Sports Cars', 'SUVs', 'Sedans', 'Hatchbacks', 'Electric Vehicles')),
    manufacturing_year INTEGER NOT NULL CHECK (manufacturing_year BETWEEN 1950 AND 2100),
    fuel_type           TEXT NOT NULL CHECK (fuel_type IN ('Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG')),
    transmission_type   TEXT NOT NULL CHECK (transmission_type IN ('Manual', 'Automatic')),
    seating_capacity    INTEGER NOT NULL CHECK (seating_capacity BETWEEN 1 AND 20),
    price_per_day       NUMERIC NOT NULL CHECK (price_per_day > 0),
    description         TEXT NOT NULL DEFAULT '',
    image_url           TEXT,
    availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'unavailable', 'maintenance')),
    created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS bookings (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_code        TEXT NOT NULL UNIQUE,
    customer_id         INTEGER NOT NULL,
    vehicle_id          INTEGER NOT NULL,
    pickup_date         TEXT NOT NULL CHECK (date(pickup_date) IS NOT NULL AND date(pickup_date) = pickup_date),
    return_date         TEXT NOT NULL CHECK (date(return_date) IS NOT NULL AND date(return_date) = return_date),
    rental_days         INTEGER NOT NULL CHECK (rental_days > 0),
    price_per_day       NUMERIC NOT NULL CHECK (price_per_day > 0),
    total_amount        NUMERIC NOT NULL CHECK (total_amount > 0),
    status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
    customer_notes      TEXT NOT NULL DEFAULT '',
    admin_notes         TEXT NOT NULL DEFAULT '',
    decided_by         INTEGER,
    decision_at         TEXT,
    created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (customer_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (decided_by) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CHECK (return_date > pickup_date),
    CHECK (rental_days = CAST(julianday(return_date) - julianday(pickup_date) AS INTEGER)),
    CHECK (abs(total_amount - (rental_days * price_per_day)) < 0.01)
);

CREATE TABLE IF NOT EXISTS payments (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_reference   TEXT NOT NULL UNIQUE,
    booking_id          INTEGER NOT NULL,
    amount              NUMERIC NOT NULL CHECK (amount > 0),
    payment_method      TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card')),
    payment_status      TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    transaction_reference TEXT UNIQUE,
    is_simulated        INTEGER NOT NULL DEFAULT 1 CHECK (is_simulated IN (0, 1)),
    paid_at             TEXT,
    created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS cancellations (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id          INTEGER NOT NULL,
    requested_by        INTEGER NOT NULL,
    reason              TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 500),
    cancellation_status TEXT NOT NULL DEFAULT 'pending' CHECK (cancellation_status IN ('pending', 'approved', 'rejected')),
    refund_amount       NUMERIC NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
    reviewed_by         INTEGER,
    admin_response      TEXT NOT NULL DEFAULT '',
    requested_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    reviewed_at         TEXT,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (requested_by) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL
);

-- Lookup and reporting indexes.
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, account_status);
CREATE INDEX IF NOT EXISTS idx_vehicles_category_status ON vehicles(category, availability_status);
CREATE INDEX IF NOT EXISTS idx_vehicles_price ON vehicles(price_per_day);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_created ON bookings(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_dates ON bookings(vehicle_id, pickup_date, return_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_booking_status ON payments(booking_id, payment_status);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cancellations_status ON cancellations(cancellation_status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_cancellations_booking ON cancellations(booking_id, requested_at DESC);

-- Enforce DFD roles at the database boundary as well as in the future API layer.
CREATE TRIGGER IF NOT EXISTS trg_booking_customer_role_insert
BEFORE INSERT ON bookings
FOR EACH ROW
WHEN COALESCE((SELECT role FROM users WHERE id = NEW.customer_id), '') <> 'customer'
BEGIN
    SELECT RAISE(ABORT, 'A booking must belong to a customer account');
END;

CREATE TRIGGER IF NOT EXISTS trg_booking_admin_role_insert
BEFORE INSERT ON bookings
FOR EACH ROW
WHEN NEW.decided_by IS NOT NULL
 AND COALESCE((SELECT role FROM users WHERE id = NEW.decided_by), '') <> 'admin'
BEGIN
    SELECT RAISE(ABORT, 'Booking decisions must be made by an admin account');
END;

CREATE TRIGGER IF NOT EXISTS trg_booking_admin_role_update
BEFORE UPDATE OF decided_by ON bookings
FOR EACH ROW
WHEN NEW.decided_by IS NOT NULL
 AND COALESCE((SELECT role FROM users WHERE id = NEW.decided_by), '') <> 'admin'
BEGIN
    SELECT RAISE(ABORT, 'Booking decisions must be made by an admin account');
END;

-- Prevent overlapping pending/confirmed rentals. Return dates are treated as exclusive,
-- so one rental may begin on the day another rental is returned.
CREATE TRIGGER IF NOT EXISTS trg_prevent_booking_overlap_insert
BEFORE INSERT ON bookings
FOR EACH ROW
WHEN NEW.status IN ('pending', 'confirmed')
BEGIN
    SELECT CASE WHEN EXISTS (
        SELECT 1
          FROM bookings existing
         WHERE existing.vehicle_id = NEW.vehicle_id
           AND existing.status IN ('pending', 'confirmed')
           AND NEW.pickup_date < existing.return_date
           AND NEW.return_date > existing.pickup_date
    ) THEN RAISE(ABORT, 'Vehicle is already booked for the selected dates') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_prevent_booking_overlap_update
BEFORE UPDATE OF vehicle_id, pickup_date, return_date, status ON bookings
FOR EACH ROW
WHEN NEW.status IN ('pending', 'confirmed')
BEGIN
    SELECT CASE WHEN EXISTS (
        SELECT 1
          FROM bookings existing
         WHERE existing.vehicle_id = NEW.vehicle_id
           AND existing.id <> NEW.id
           AND existing.status IN ('pending', 'confirmed')
           AND NEW.pickup_date < existing.return_date
           AND NEW.return_date > existing.pickup_date
    ) THEN RAISE(ABORT, 'Vehicle is already booked for the selected dates') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_customer_role_insert
BEFORE INSERT ON cancellations
FOR EACH ROW
WHEN COALESCE((SELECT role FROM users WHERE id = NEW.requested_by), '') <> 'customer'
BEGIN
    SELECT RAISE(ABORT, 'A cancellation request must be submitted by a customer');
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_admin_role_insert
BEFORE INSERT ON cancellations
FOR EACH ROW
WHEN NEW.reviewed_by IS NOT NULL
 AND COALESCE((SELECT role FROM users WHERE id = NEW.reviewed_by), '') <> 'admin'
BEGIN
    SELECT RAISE(ABORT, 'Cancellations must be reviewed by an admin account');
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_admin_role_update
BEFORE UPDATE OF reviewed_by ON cancellations
FOR EACH ROW
WHEN NEW.reviewed_by IS NOT NULL
 AND COALESCE((SELECT role FROM users WHERE id = NEW.reviewed_by), '') <> 'admin'
BEGIN
    SELECT RAISE(ABORT, 'Cancellations must be reviewed by an admin account');
END;

-- A customer may only request cancellation of their own active booking.
CREATE TRIGGER IF NOT EXISTS trg_cancellation_booking_owner_insert
BEFORE INSERT ON cancellations
FOR EACH ROW
WHEN COALESCE((SELECT customer_id FROM bookings WHERE id = NEW.booking_id), -1) <> NEW.requested_by
BEGIN
    SELECT RAISE(ABORT, 'A customer can only cancel their own booking');
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_booking_owner_update
BEFORE UPDATE OF booking_id, requested_by ON cancellations
FOR EACH ROW
WHEN COALESCE((SELECT customer_id FROM bookings WHERE id = NEW.booking_id), -1) <> NEW.requested_by
BEGIN
    SELECT RAISE(ABORT, 'A customer can only cancel their own booking');
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_active_booking_insert
BEFORE INSERT ON cancellations
FOR EACH ROW
WHEN COALESCE((SELECT status FROM bookings WHERE id = NEW.booking_id), '') NOT IN ('pending', 'confirmed')
BEGIN
    SELECT RAISE(ABORT, 'Only pending or confirmed bookings can be cancelled');
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_approval_validity
BEFORE UPDATE OF cancellation_status ON cancellations
FOR EACH ROW
WHEN NEW.cancellation_status = 'approved'
 AND COALESCE((SELECT status FROM bookings WHERE id = NEW.booking_id), '') NOT IN ('pending', 'confirmed')
BEGIN
    SELECT RAISE(ABORT, 'Only pending or confirmed bookings can be cancelled');
END;

-- Approval updates the booking record as required by DFD process 5.0.
CREATE TRIGGER IF NOT EXISTS trg_cancellation_approved_after_insert
AFTER INSERT ON cancellations
FOR EACH ROW
WHEN NEW.cancellation_status = 'approved'
BEGIN
    UPDATE bookings SET status = 'cancelled' WHERE id = NEW.booking_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_cancellation_approved_after_update
AFTER UPDATE OF cancellation_status ON cancellations
FOR EACH ROW
WHEN NEW.cancellation_status = 'approved' AND OLD.cancellation_status <> 'approved'
BEGIN
    UPDATE bookings SET status = 'cancelled' WHERE id = NEW.booking_id;
END;

-- Keep updated_at reliable when rows are changed by future API modules.
CREATE TRIGGER IF NOT EXISTS trg_users_updated_at
AFTER UPDATE ON users
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE users SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_vehicles_updated_at
AFTER UPDATE ON vehicles
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE vehicles SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_bookings_updated_at
AFTER UPDATE ON bookings
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE bookings SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_payments_updated_at
AFTER UPDATE ON payments
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE payments SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
