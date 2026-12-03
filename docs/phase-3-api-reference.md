# Phase 3 – Backend REST API Reference

Base URL: `http://localhost:5000/api`

All JSON errors use `{ "message": "..." }`. Database conflicts return HTTP 409.

## Public vehicle endpoints

- `GET /vehicles` – search and paginate. Query: `search`, `category`, `minPrice`, `maxPrice`, `availability`, `sort` (`price-low`, `price-high`, `name`, `newest`), `page`, `limit`.
- `GET /vehicles/:id` – vehicle details.

## Admin vehicle endpoints

- `POST /vehicles` – create vehicle.
- `PATCH /vehicles/:id` – update supplied vehicle fields.
- `DELETE /vehicles/:id` – delete only when no booking history prevents it.

Vehicle write endpoints require an admin identity from the Phase 4 JWT middleware.

## Booking endpoints

- `POST /bookings` – customer creates a booking. Body: `{ "vehicle_id": 1, "pickup_date": "YYYY-MM-DD", "return_date": "YYYY-MM-DD", "customer_notes": "" }`.
- `GET /bookings/mine` – current user's bookings.
- `GET /bookings/:id` – booking details (owner or admin).
- `GET /bookings` – admin list; optional `status` filter.
- `PATCH /bookings/:id/status` – admin decision; body `{ "status": "confirmed|rejected|completed", "admin_notes": "" }`.

Booking creation uses a SQLite transaction, snapshots the current daily price, calculates rental days, and relies on the Phase 2 overlap trigger to prevent double booking.

## Payment endpoints

- `POST /payments` – current customer records a demo payment for a confirmed booking. Body `{ "booking_id": 1, "payment_method": "cash|upi|card" }`.
- `GET /payments/mine` – current user's payment history.
- `GET /payments` – admin payment list.
- `PATCH /payments/:id/status` – admin updates a payment record.

UPI/card are simulated records only. No real money is processed.

## Cancellation endpoints

- `POST /cancellations` – customer requests cancellation. Body `{ "booking_id": 1, "reason": "..." }`.
- `GET /cancellations/mine` – current user's requests.
- `GET /cancellations` – admin list.
- `PATCH /cancellations/:id/review` – admin approves/rejects. Body `{ "decision": "approved|rejected", "admin_response": "", "refund_amount": 0 }`.

Approval invokes the Phase 2 SQLite trigger that changes the booking to `cancelled`.

## Customer and report endpoints

- `GET /customers?search=` – admin customer listing.
- `PATCH /customers/:id/status` – admin account status update (`active`, `inactive`, `suspended`).
- `GET /reports/summary` – admin dashboard counts and monthly paid revenue.
- `GET /reports/bookings.csv` – admin CSV export.

## Authentication integration boundary

Phase 3 establishes authorization middleware contracts. Protected routes expect `req.user = { id, role }` from verified authentication middleware. Until Phase 4 JWT authentication is connected, protected endpoints intentionally return HTTP 401. Do not remove these guards or send customer/admin IDs from the browser as a substitute for authentication.
