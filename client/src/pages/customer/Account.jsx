import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CarFront } from 'lucide-react';
import { api, errorMessage, formatDate, methodLabel, money } from '../../services/api.js';
import StatusPill from '../../components/StatusPill.jsx';

function Bookings() {
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [action, setAction] = useState(null); // { id, type: 'pay' | 'cancel' | 'details', ... }
  const [busy, setBusy] = useState(false);

  const load = () => Promise.all([api.get('/bookings/mine'), api.get('/payments/mine'), api.get('/cancellations/mine')])
    .then(([b, p, c]) => { setBookings(b.data.data || []); setPayments(p.data.data || []); setCancellations(c.data.data || []); setError(''); })
    .catch((err) => setError(errorMessage(err)))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const run = async (request, message) => {
    setBusy(true); setError(''); setNotice('');
    try { await request(); setNotice(message); setAction(null); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const pay = (e) => { e.preventDefault(); run(() => api.post('/payments', { booking_id: action.id, payment_method: action.method }), 'Demo payment recorded. No real money was charged.'); };
  const cancel = (e) => { e.preventDefault(); run(() => api.post('/cancellations', { booking_id: action.id, reason: action.reason }), 'Cancellation request sent. Our team will review it.'); };
  const showDetails = async (id) => {
    if (action?.id === id && action.type === 'details') return setAction(null);
    setError('');
    try { const r = await api.get(`/bookings/${id}`); setAction({ id, type: 'details', data: r.data.data }); }
    catch (err) { setError(errorMessage(err)); }
  };

  if (loading) return <p className="loading">Loading your bookings…</p>;
  return (
    <section>
      {notice && <p className="notice notice-ok">{notice}</p>}
      {error && <p className="notice">{error}</p>}
      {!bookings.length ? (
        <div className="empty"><CarFront size={36} /><h3>No bookings yet</h3><p>Pick a vehicle to request your first booking.</p><Link className="btn" to="/vehicles">Browse the collection <ArrowUpRight size={17} /></Link></div>
      ) : (
        <div className="booking-list">
          {bookings.map((b) => {
            const paid = payments.find((p) => p.booking_id === b.id && p.payment_status === 'paid');
            const payment = paid || payments.find((p) => p.booking_id === b.id);
            const request = cancellations.find((c) => c.booking_id === b.id);
            const active = ['pending', 'confirmed'].includes(b.status);
            const mine = action?.id === b.id ? action : null;
            return (
              <article className="booking-card" key={b.id}>
                {b.image_url ? <img src={b.image_url} alt="" /> : <span className="admin-noimg"><CarFront size={22} /></span>}
                <div className="booking-main">
                  <div className="booking-head"><div><p className="eyebrow">{b.booking_code}</p><h3>{b.vehicle_name}</h3></div><StatusPill value={b.status} /></div>
                  <p className="booking-meta">{formatDate(b.pickup_date)} → {formatDate(b.return_date)} · {b.rental_days} day{b.rental_days === 1 ? '' : 's'} · <b>{money(b.total_amount)}</b></p>
                  <p className="booking-meta">
                    {payment ? <>Payment <StatusPill value={payment.payment_status} /> {methodLabel(payment.payment_method)} · {payment.payment_reference}</> : b.status === 'confirmed' ? 'Confirmed — payment due' : b.status === 'pending' ? 'Waiting for confirmation' : 'No payment recorded'}
                    {request && <> · Cancellation request: <StatusPill value={request.cancellation_status} />{request.admin_response ? ` “${request.admin_response}”` : ''}{Number(request.refund_amount) > 0 ? ` · Refund ${money(request.refund_amount)}` : ''}</>}
                  </p>
                  <div className="row-actions">
                    <button onClick={() => showDetails(b.id)}>{mine?.type === 'details' ? 'Hide details' : 'Details'}</button>
                    {b.status === 'confirmed' && !paid && <button onClick={() => setAction({ id: b.id, type: 'pay', method: 'upi' })}>Pay now</button>}
                    {active && (!request || request.cancellation_status === 'rejected') && <button className="danger" onClick={() => setAction({ id: b.id, type: 'cancel', reason: '' })}>Request cancellation</button>}
                  </div>
                  {mine?.type === 'details' && (
                    <dl className="detail-list">
                      <div><dt>Requested</dt><dd>{formatDate(mine.data.created_at)}</dd></div>
                      <div><dt>Rate</dt><dd>{money(mine.data.price_per_day)} / day</dd></div>
                      <div><dt>Decision</dt><dd>{mine.data.decision_at ? formatDate(mine.data.decision_at) : 'Not yet reviewed'}</dd></div>
                      <div><dt>Your notes</dt><dd>{mine.data.customer_notes || '—'}</dd></div>
                      <div><dt>Notes from Drivehaus</dt><dd>{mine.data.admin_notes || '—'}</dd></div>
                    </dl>
                  )}
                  {mine?.type === 'pay' && (
                    <form className="inline-form" onSubmit={pay}>
                      <label>Pay {money(b.total_amount)} by<select value={mine.method} onChange={(e) => setAction({ ...mine, method: e.target.value })}><option value="upi">UPI</option><option value="card">Card</option><option value="cash">Cash</option></select></label>
                      <button className="btn btn-small" disabled={busy}>{busy ? 'Paying…' : 'Confirm payment'}</button>
                      <button type="button" className="btn btn-small btn-outline" onClick={() => setAction(null)}>Close</button>
                      <p className="fineprint">This is a demo payment. No real money is charged.</p>
                    </form>
                  )}
                  {mine?.type === 'cancel' && (
                    <form className="inline-form" onSubmit={cancel}>
                      <label className="grow">Reason for cancelling<input required minLength="3" maxLength="500" value={mine.reason} onChange={(e) => setAction({ ...mine, reason: e.target.value })} /></label>
                      <button className="btn btn-small" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
                      <button type="button" className="btn btn-small btn-outline" onClick={() => setAction(null)}>Close</button>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {payments.length > 0 && (
        <>
          <h2 className="section-title">Payments</h2>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Reference</th><th>Booking</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
            {payments.map((p) => <tr key={p.id}><td>{p.payment_reference}</td><td>{p.booking_code}</td><td>{methodLabel(p.payment_method)}</td><td>{money(p.amount)}</td><td><StatusPill value={p.payment_status} /></td><td>{formatDate(p.paid_at || p.created_at)}</td></tr>)}
          </tbody></table></div>
        </>
      )}
    </section>
  );
}

function Profile({ onUserUpdate }) {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ full_name: '', phone: '' });
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' });
  const [state, setState] = useState({}); // { profileOk, profileError, passwordOk, passwordError, busy }

  useEffect(() => {
    api.get('/auth/me').then((r) => { setProfile(r.data.user); setForm({ full_name: r.data.user.full_name || '', phone: r.data.user.phone || '' }); })
      .catch((err) => setState({ profileError: errorMessage(err) }));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault(); setState({ busy: 'profile' });
    try { const r = await api.patch('/auth/profile', form); setProfile(r.data.user); onUserUpdate(r.data.user); setState({ profileOk: 'Profile updated.' }); }
    catch (err) { setState({ profileError: errorMessage(err) }); }
  };
  const savePassword = async (e) => {
    e.preventDefault(); setState({ busy: 'password' });
    try { const r = await api.post('/auth/change-password', passwords); setPasswords({ current_password: '', new_password: '' }); setState({ passwordOk: r.data.message }); }
    catch (err) { setState({ passwordError: errorMessage(err) }); }
  };

  return (
    <section className="profile-grid">
      <form className="form-card" onSubmit={saveProfile}>
        <h2>Your details</h2>
        <label>Email address<input value={profile?.email || ''} disabled /></label>
        <label>Full name<input required minLength="2" maxLength="100" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
        <label>Phone number<input maxLength="20" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        {state.profileError && <p className="form-error">{state.profileError}</p>}
        {state.profileOk && <p className="form-success">{state.profileOk}</p>}
        <button className="btn" disabled={state.busy === 'profile'}>{state.busy === 'profile' ? 'Saving…' : 'Save details'}</button>
      </form>
      <form className="form-card" onSubmit={savePassword}>
        <h2>Change password</h2>
        <label>Current password<input required type="password" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} /></label>
        <label>New password<input required type="password" minLength="8" maxLength="72" value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} /></label>
        {state.passwordError && <p className="form-error">{state.passwordError}</p>}
        {state.passwordOk && <p className="form-success">{state.passwordOk}</p>}
        <button className="btn" disabled={state.busy === 'password'}>{state.busy === 'password' ? 'Saving…' : 'Change password'}</button>
      </form>
    </section>
  );
}

export default function Account({ user, onUserUpdate }) {
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState(isAdmin ? 'profile' : 'bookings');
  return (
    <main className="page-wrap wrap">
      <div className="page-hero">
        <p className="eyebrow">YOUR DRIVEHAUS ACCOUNT</p>
        <h1>Welcome, <i>{user?.full_name?.split(' ')[0] || 'driver'}.</i></h1>
        <p>Signed in as {user?.email}{isAdmin ? ' · Administrator' : ''}.</p>
      </div>
      <div className="tabs">
        {!isAdmin && <button className={tab === 'bookings' ? 'active' : ''} onClick={() => setTab('bookings')}>My bookings</button>}
        <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>Profile</button>
        {isAdmin && <Link to="/admin">Admin dashboard <ArrowUpRight size={14} /></Link>}
      </div>
      {tab === 'bookings' && !isAdmin ? <Bookings /> : <Profile onUserUpdate={onUserUpdate} />}
    </main>
  );
}
