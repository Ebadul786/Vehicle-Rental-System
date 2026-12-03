# DRIVEHAUS — SQLite Database Design

## 1. Design objective

The database implements the data stores and relationships required by the Vehicle Rental Management System DFD. It stores user accounts, fleet inventory, rental bookings, payment records and cancellation requests in SQLite.

## 2. Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "creates as customer"
    VEHICLES ||--o{ BOOKINGS : "is reserved in"
    USERS o|--o{ BOOKINGS : "approves as admin"
    BOOKINGS ||--o{ PAYMENTS : "has payment records"
    BOOKINGS ||--o{ CANCELLATIONS : "may have requests"
    USERS ||--o{ CANCELLATIONS : "submits"
    USERS o|--o{ CANCELLATIONS : "reviews as admin"

    USERS {
        int id PK
        string full_name
        string email UK
        string phone UK
        string password_hash
        string role
        string account_status
        datetime created_at
        datetime updated_at
    }
    VEHICLES {
        int id PK
        string vehicle_name
        string brand
        string model
        string registration_number UK
        string category
        int manufacturing_year
        string fuel_type
        string transmission_type
        int seating_capacity
        decimal price_per_day
        string availability_status
    }
    BOOKINGS {
        int id PK
        string booking_code UK
        int customer_id FK
        int vehicle_id FK
        date pickup_date
        date return_date
        int rental_days
        decimal price_per_day
        decimal total_amount
        string status
        int decided_by FK
    }
    PAYMENTS {
        int id PK
        string payment_reference UK
        int booking_id FK
        decimal amount
        string payment_method
        string payment_status
        string transaction_reference UK
        boolean is_simulated
    }
    CANCELLATIONS {
        int id PK
        int booking_id FK
        int requested_by FK
        string reason
        string cancellation_status
        decimal refund_amount
        int reviewed_by FK
    }
```

## 3. DFD process-to-table mapping

| DFD process | Primary tables | Stored information |
|---|---|---|
| 1.0 Manage User Accounts | `users` | Customer/admin identity, credentials hash, role and account status |
| 2.0 Manage Vehicles | `vehicles` | Fleet specifications, category, rental price and operational status |
| 3.0 Manage Bookings | `bookings`, `users`, `vehicles` | Customer, vehicle, rental dates, price snapshot, booking decision and confirmation code |
| 4.0 Manage Payments | `payments`, `bookings` | Payment amount, method, transaction reference, status and simulated/live indicator |
| 5.0 Manage Cancellations | `cancellations`, `bookings`, `users` | Cancellation reason, request/review history, refund amount and linked booking status |
| 6.0 Generate Reports | All five tables | Customer, vehicle, booking, payment and revenue aggregations |

## 4. Important integrity decisions

1. **Booking price snapshot:** Each booking stores `price_per_day` and `total_amount`. Later vehicle price changes therefore do not rewrite historical booking totals.
2. **Exclusive return date:** The rental interval is `[pickup_date, return_date)`. A booking returning on 12 January does not prevent another rental from starting on 12 January.
3. **Overlap protection:** SQLite triggers prevent overlapping `pending` and `confirmed` bookings for the same vehicle. This is a second line of protection in addition to the future booking API validation and transaction.
4. **Cancellation ownership:** The cancellation requester must be the customer who owns the booking. Only active `pending` or `confirmed` bookings can be cancelled.
5. **Cancellation approval:** When an admin approves a cancellation, the linked booking is changed to `cancelled` by a database trigger.
6. **Historical retention:** Foreign keys restrict deletion of users, vehicles or bookings when rental/payment/cancellation history depends on them.
7. **Payment honesty:** Seed payment data is marked `is_simulated = 1`. A real UPI/card payment is not processed by this database layer.

## 5. Database initialization

The canonical SQL schema is `server/database/init.sql`. The JavaScript database connection is `server/database/database.js`; it enables SQLite foreign keys on each connection and uses a persistent file configured by `DATABASE_FILE`.

```bash
npm run db:init
npm run db:seed
npm run db:test
```

The default SQLite file is `server/database/vehicle_rental.sqlite`.
