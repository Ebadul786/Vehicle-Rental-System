import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { api, errorMessage, formatDate, money } from '../../services/api.js';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (date, days) => {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

export default function BookingForm({ car }) {
  const [form, setForm] = useState({ pickup_date: '', return_date: '', customer_notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const days = form.pickup_date && form.return_date
    ? Math.round((new Date(`${form.return_date}T00:00:00Z`) - new Date(`${form.pickup_date}T00:00:00Z`)) / 86400000)
    : 0;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/bookings', { vehicle_id: car.id, ...form });
      setBooking(r.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (booking) {
    return (
      <div className="booking-box">
        <div className="success">
          <Check size={30} />
          <h3>Booking request sent</h3>
          <p>
            {booking.booking_code} · {formatDate(booking.pickup_date)} to {formatDate(booking.return_date)} · {money(booking.total_amount)}.
            Our team will confirm it shortly.
          </p>
          <Link className="btn" to="/account">View my bookings <ArrowUpRight size={17} /></Link>
        </div>
      </div>
    );
  }

  return (
    <form className="booking-box" onSubmit={submit}>
      <h3>Request a booking</h3>
      <div className="booking-dates">
        <label>Pickup date<input required type="date" name="pickup_date" min={today()} value={form.pickup_date} onChange={change} /></label>
        <label>Return date<input required type="date" name="return_date" min={addDays(form.pickup_date || today(), 1)} value={form.return_date} onChange={change} /></label>
      </div>
      <label>Notes (optional)<textarea rows="2" maxLength="1000" name="customer_notes" value={form.customer_notes} onChange={change} /></label>
      {days > 0 && <p className="booking-total">{days} day{days === 1 ? '' : 's'} × {money(car.price_per_day)} = <b>{money(days * Number(car.price_per_day))}</b></p>}
      {error && <p className="form-error">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Request booking'} <ArrowUpRight size={17} /></button>
      <p className="fineprint">Your request is confirmed by our team. You pay after it is confirmed.</p>
    </form>
  );
}
