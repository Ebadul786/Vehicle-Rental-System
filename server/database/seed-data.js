import bcrypt from 'bcryptjs';
import { initializeDatabase } from './database.js';

export const DEMO_ACCOUNTS = [
  { role: 'admin', email: 'admin@drivehaus.in', password: 'Admin@123' },
  { role: 'customer', email: 'customer@drivehaus.in', password: 'Customer@123' },
];

// Adds the demo accounts, vehicles, bookings, payments and cancellation.
// Safe to run more than once: records that already exist are left alone.
export function seedDemoData(database) {
  function dateOffset(daysFromToday) {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + daysFromToday);
    return date.toISOString().slice(0, 10);
  }

  function insertUser({ fullName, email, phone, password, role }) {
    const existing = database.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return existing.id;

    const passwordHash = bcrypt.hashSync(password, 12);
    const result = database.prepare(`
      INSERT INTO users (full_name, email, phone, password_hash, role)
      VALUES (@fullName, @email, @phone, @passwordHash, @role)
    `).run({ fullName, email, phone, passwordHash, role });
    return Number(result.lastInsertRowid);
  }

  function insertVehicle(vehicle) {
    const existing = database.prepare(
      'SELECT id FROM vehicles WHERE registration_number = ?'
    ).get(vehicle.registrationNumber);
    if (existing) return existing.id;

    const result = database.prepare(`
      INSERT INTO vehicles (
        vehicle_name, brand, model, registration_number, category,
        manufacturing_year, fuel_type, transmission_type, seating_capacity,
        price_per_day, description, image_url, availability_status
      ) VALUES (
        @vehicleName, @brand, @model, @registrationNumber, @category,
        @manufacturingYear, @fuelType, @transmissionType, @seatingCapacity,
        @pricePerDay, @description, @imageUrl, 'available'
      )
    `).run(vehicle);
    return Number(result.lastInsertRowid);
  }

  function insertBooking(booking) {
    const existing = database.prepare(
      'SELECT id FROM bookings WHERE booking_code = ?'
    ).get(booking.bookingCode);
    if (existing) return existing.id;

    const result = database.prepare(`
      INSERT INTO bookings (
        booking_code, customer_id, vehicle_id, pickup_date, return_date,
        rental_days, price_per_day, total_amount, status, customer_notes,
        admin_notes, decided_by, decision_at
      ) VALUES (
        @bookingCode, @customerId, @vehicleId, @pickupDate, @returnDate,
        @rentalDays, @pricePerDay, @totalAmount, @status, @customerNotes,
        @adminNotes, @decidedBy, @decisionAt
      )
    `).run(booking);
    return Number(result.lastInsertRowid);
  }

  function insertPayment(payment) {
    database.prepare(`
      INSERT OR IGNORE INTO payments (
        payment_reference, booking_id, amount, payment_method,
        payment_status, transaction_reference, is_simulated, paid_at
      ) VALUES (
        @paymentReference, @bookingId, @amount, @paymentMethod,
        @paymentStatus, @transactionReference, 1, @paidAt
      )
    `).run(payment);
  }

  function runSeed() {
    initializeDatabase(database);

    const adminId = insertUser({
      fullName: 'DriveHaus Administrator',
      email: 'admin@drivehaus.in',
      phone: '+919800000001',
      password: 'Admin@123',
      role: 'admin',
    });
    const customerId = insertUser({
      fullName: 'Demo Customer',
      email: 'customer@drivehaus.in',
      phone: '+919800000002',
      password: 'Customer@123',
      role: 'customer',
    });

    const vehicles = [
      {
        vehicleName: 'Mercedes-AMG GT', brand: 'Mercedes-AMG', model: 'GT',
        registrationNumber: 'WB-DRH-1001', category: 'Sports Cars', manufacturingYear: 2024,
        fuelType: 'Petrol', transmissionType: 'Automatic', seatingCapacity: 2,
        pricePerDay: 14500, description: 'A hand-built V8 grand tourer with a dramatic presence.',
        imageUrl: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1200&q=85',
      },
      {
        vehicleName: 'BMW 5 Series', brand: 'BMW', model: '5 Series',
        registrationNumber: 'WB-DRH-1002', category: 'Luxury Cars', manufacturingYear: 2023,
        fuelType: 'Petrol', transmissionType: 'Automatic', seatingCapacity: 5,
        pricePerDay: 6200, description: 'Sporty luxury sedan for comfortable city and highway drives.',
        imageUrl: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=85',
      },
      {
        vehicleName: 'Porsche Panamera', brand: 'Porsche', model: 'Panamera',
        registrationNumber: 'WB-DRH-1003', category: 'Luxury Cars', manufacturingYear: 2024,
        fuelType: 'Petrol', transmissionType: 'Automatic', seatingCapacity: 4,
        pricePerDay: 12500, description: 'A four-door grand tourer with unmistakable Porsche character.',
        imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85',
      },
      {
        vehicleName: 'Honda CR-V', brand: 'Honda', model: 'CR-V',
        registrationNumber: 'WB-DRH-1004', category: 'SUVs', manufacturingYear: 2023,
        fuelType: 'Petrol', transmissionType: 'Automatic', seatingCapacity: 5,
        pricePerDay: 4800, description: 'A capable, spacious SUV that is ready for any road.',
        imageUrl: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=85',
      },
      {
        vehicleName: 'Hyundai Verna', brand: 'Hyundai', model: 'Verna',
        registrationNumber: 'WB-DRH-1005', category: 'Sedans', manufacturingYear: 2024,
        fuelType: 'Petrol', transmissionType: 'Manual', seatingCapacity: 5,
        pricePerDay: 2600, description: 'Comfortable everyday sedan with a spacious cabin.',
        imageUrl: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1200&q=85',
      },
      {
        vehicleName: 'Tata Nexon EV', brand: 'Tata', model: 'Nexon EV',
        registrationNumber: 'WB-DRH-1006', category: 'Electric Vehicles', manufacturingYear: 2024,
        fuelType: 'Electric', transmissionType: 'Automatic', seatingCapacity: 5,
        pricePerDay: 3200, description: 'Quiet electric SUV for efficient urban travel, with fast charging.',
        imageUrl: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=1200&q=85',
      },
    ];

    const vehicleIds = vehicles.map(insertVehicle);
    const completedStart = dateOffset(-45);
    const completedEnd = dateOffset(-43);
    const completedBookingId = insertBooking({
      bookingCode: 'DH-DEMO-0001', customerId, vehicleId: vehicleIds[0],
      pickupDate: completedStart, returnDate: completedEnd, rentalDays: 2,
      pricePerDay: 6500, totalAmount: 13000, status: 'completed',
      customerNotes: 'Seeded sample booking for dashboard demonstration.',
      adminNotes: 'Demo rental completed.', decidedBy: adminId,
      decisionAt: `${completedStart}T10:00:00.000Z`,
    });

    const secondStart = dateOffset(-25);
    const secondEnd = dateOffset(-23);
    const cancelledBookingId = insertBooking({
      bookingCode: 'DH-DEMO-0002', customerId, vehicleId: vehicleIds[1],
      pickupDate: secondStart, returnDate: secondEnd, rentalDays: 2,
      pricePerDay: 6200, totalAmount: 12400, status: 'confirmed',
      customerNotes: 'Seeded cancelled booking for cancellation history demonstration.',
      adminNotes: 'Cancelled in demo data.', decidedBy: adminId,
      decisionAt: `${secondStart}T10:00:00.000Z`,
    });

    insertPayment({
      paymentReference: 'DH-PAY-DEMO-0001', bookingId: completedBookingId,
      amount: 13000, paymentMethod: 'upi', paymentStatus: 'paid',
      transactionReference: 'DEMO-UPI-0001', paidAt: `${completedEnd}T09:30:00.000Z`,
    });
    insertPayment({
      paymentReference: 'DH-PAY-DEMO-0002', bookingId: cancelledBookingId,
      amount: 12400, paymentMethod: 'card', paymentStatus: 'refunded',
      transactionReference: 'DEMO-CARD-0002', paidAt: `${secondEnd}T09:30:00.000Z`,
    });

    database.prepare(`
      INSERT INTO cancellations (
        booking_id, requested_by, reason, cancellation_status,
        refund_amount, reviewed_by, admin_response, reviewed_at
      )
      SELECT ?, ?, ?, 'approved', ?, ?, ?, ?
      WHERE NOT EXISTS (
        SELECT 1 FROM cancellations WHERE booking_id = ? AND reason = ?
      )
    `).run(
      cancelledBookingId, customerId, 'Change in travel plan', 12400,
      adminId, 'Demo cancellation approved and payment refunded.',
      `${secondStart}T11:00:00.000Z`, cancelledBookingId, 'Change in travel plan',
    );
  }

  runSeed();
}

// Fills a brand-new (empty) database so the site always has demo data,
// e.g. after a restart on hosting without a persistent disk.
export function seedIfEmpty(database) {
  initializeDatabase(database);
  const users = database.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (users > 0) return false;
  seedDemoData(database);
  return true;
}
