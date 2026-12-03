# SQLite database — Phase 2

The SQLite schema is defined in `init.sql`. `database.js` resolves the configured database path relative to the repository root (not the shell's current working directory), creates the parent folder, enables foreign keys, and configures a busy timeout. File-backed databases use WAL mode.

## Setup commands

Run from the repository root:

```bash
npm run db:init
npm run db:seed
# or initialize and seed in one command
npm run db:setup
```

The database file defaults to `server/database/vehicle_rental.sqlite`. Override it with `DATABASE_FILE` in the root `.env` file. Use `:memory:` only for tests.

## Tables and relationships

| Table | Purpose | Main relationships |
|---|---|---|
| `users` | Customer and admin accounts | Customers have many bookings; admins can approve bookings and cancellations |
| `vehicles` | Fleet inventory and rental pricing | A vehicle has many bookings over time |
| `bookings` | Rental requests, date range, price snapshot and status | Belongs to one customer and one vehicle; has payment and cancellation records |
| `payments` | Payment ledger / simulated payment record | Belongs to one booking; multiple payment records can exist per booking |
| `cancellations` | Cancellation request and admin decision history | Belongs to a booking, requested by a customer and optionally reviewed by an admin |

## Important database rules

- Foreign keys are enabled on every connection.
- Email and vehicle registration numbers are unique.
- Role, category, fuel, transmission, availability, booking, payment and cancellation statuses are checked against allowed values.
- Rental dates must be ISO `YYYY-MM-DD`; return date must be later than pickup date; rental days and total amount must match the saved price snapshot.
- A database trigger prevents overlapping `pending` or `confirmed` bookings for the same vehicle. Return dates are exclusive, so a new rental may start on the previous rental's return date.
- Only customer accounts can own bookings and request cancellations; admin accounts are required for booking and cancellation decisions.
- Approving a cancellation changes the linked booking status to `cancelled`.
- Vehicle deletion is restricted when rental history references that vehicle. User deletion is similarly restricted where history exists.
- Passwords in seed records are bcryptjs hashes, never plaintext.
- Seed payment records are explicitly marked simulated. No actual UPI or card processor is connected.

## Demo accounts created by `db:seed`

| Role | Email | Password |
|---|---|---|
| Admin | `admin@drivehaus.in` | `Admin@123` |
| Customer | `customer@drivehaus.in` | `Customer@123` |

These are local demonstration credentials. Change them before deploying the application.

## Validation

```bash
npm run db:test
```

The smoke test uses an in-memory SQLite database and checks table creation, foreign-key enforcement, unique registration numbers, overlapping booking prevention, adjacent date ranges and cancellation approval behavior.
