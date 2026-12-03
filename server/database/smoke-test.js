import assert from 'node:assert/strict';
import { createDatabase, initializeDatabase } from './database.js';

const testDb = createDatabase(':memory:');

function addUser(fullName, email, role) {
  return Number(testDb.prepare(`
    INSERT INTO users (full_name, email, password_hash, role)
    VALUES (?, ?, 'test-hash', ?)
  `).run(fullName, email, role).lastInsertRowid);
}

function addVehicle(registrationNumber) {
  return Number(testDb.prepare(`
    INSERT INTO vehicles (
      vehicle_name, brand, model, registration_number, category,
      manufacturing_year, fuel_type, transmission_type, seating_capacity,
      price_per_day
    ) VALUES (?, 'Test', 'Model', ?, 'Sedans', 2024, 'Petrol', 'Manual', 5, 1000)
  `).run(`Test Vehicle ${registrationNumber}`, registrationNumber).lastInsertRowid);
}

function addBooking({ code, customerId, vehicleId, pickup, returned, status = 'pending' }) {
  const days = Math.round((Date.parse(`${returned}T00:00:00Z`) - Date.parse(`${pickup}T00:00:00Z`)) / 86400000);
  return testDb.prepare(`
    INSERT INTO bookings (
      booking_code, customer_id, vehicle_id, pickup_date, return_date,
      rental_days, price_per_day, total_amount, status
    ) VALUES (?, ?, ?, ?, ?, ?, 1000, ?, ?)
  `).run(code, customerId, vehicleId, pickup, returned, days, days * 1000, status);
}

try {
  initializeDatabase(testDb);

  const customerId = addUser('Test Customer', 'customer@test.local', 'customer');
  const adminId = addUser('Test Admin', 'admin@test.local', 'admin');
  const vehicleId = addVehicle('TEST-001');

  addBooking({
    code: 'TEST-BOOKING-001', customerId, vehicleId,
    pickup: '2030-01-10', returned: '2030-01-12',
  });

  assert.throws(() => addBooking({
    code: 'TEST-BOOKING-OVERLAP', customerId, vehicleId,
    pickup: '2030-01-11', returned: '2030-01-13',
  }), /already booked/);

  // Adjacent bookings are valid because the prior return date is exclusive.
  addBooking({
    code: 'TEST-BOOKING-ADJACENT', customerId, vehicleId,
    pickup: '2030-01-12', returned: '2030-01-14',
  });

  assert.throws(() => testDb.prepare(`
    INSERT INTO vehicles (
      vehicle_name, brand, model, registration_number, category,
      manufacturing_year, fuel_type, transmission_type, seating_capacity,
      price_per_day
    ) VALUES ('Duplicate', 'Test', 'Model', 'TEST-001', 'Sedans', 2024, 'Petrol', 'Manual', 5, 1000)
  `).run(), /UNIQUE constraint failed/);

  const booking = testDb.prepare(
    "SELECT id FROM bookings WHERE booking_code = 'TEST-BOOKING-001'"
  ).get();
  testDb.prepare(`
    INSERT INTO cancellations (booking_id, requested_by, reason)
    VALUES (?, ?, 'Test cancellation request')
  `).run(booking.id, customerId);
  const cancellation = testDb.prepare(
    'SELECT id FROM cancellations WHERE booking_id = ?'
  ).get(booking.id);
  testDb.prepare(`
    UPDATE cancellations
       SET cancellation_status = 'approved', reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
     WHERE id = ?
  `).run(adminId, cancellation.id);
  assert.equal(
    testDb.prepare('SELECT status FROM bookings WHERE id = ?').get(booking.id).status,
    'cancelled',
    'Approving a cancellation should update its booking status',
  );

  assert.equal(testDb.pragma('foreign_keys', { simple: true }), 1);
  assert.deepEqual(
    testDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((row) => row.name),
    ['bookings', 'cancellations', 'payments', 'sqlite_sequence', 'users', 'vehicles'],
  );

  console.log('SQLite smoke tests passed: schema, constraints, foreign keys, booking overlap, adjacent dates and cancellation approval.');
} catch (error) {
  console.error('SQLite smoke tests failed:', error);
  process.exitCode = 1;
} finally {
  testDb.close();
}
