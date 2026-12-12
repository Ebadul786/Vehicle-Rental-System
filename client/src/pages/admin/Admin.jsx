import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { api, errorMessage, formatDate, methodLabel, money } from '../../services/api.js';
import StatusPill from '../../components/StatusPill.jsx';
import AdminVehicles from './AdminVehicles.jsx';

// Shared loader for the admin lists: fetches rows, and runs an action then reloads.
function useAdminList(path, params) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify(params || {});
  const load = () => api.get(path, { params }).then((r) => { setRows(r.data.data || []); setError(''); })
    .catch((err) => setError(errorMessage(err))).finally(() => setLoading(false));
  useEffect(() => { load(); }, [key]);
  const run = async (request, message) => {
    setBusy(true); setError(''); setNotice('');
    try { await request(); setNotice(message); await load(); return true; }
    catch (err) { setError(errorMessage(err)); return false; }
    finally { setBusy(false); }
  };
  return { rows, loading, error, notice, busy, run };
}

const Messages = ({ list }) => <>{list.notice && <p className="notice notice-ok">{list.notice}</p>}{list.error && <p className="notice">{list.error}</p>}</>;

function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/reports/summary').then((r) => setData(r.data.data)).catch((err) => setError(errorMessage(err))); }, []);
  const download = async () => {
    setError('');
    try {
      const r = await api.get('/reports/bookings.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const link = document.createElement('a');
      link.href = url; link.download = 'vehicle-rental-bookings.csv';
      document.body.appendChild(link); link.click(); link.remove();
      URL.revokeObjectURL(url);
    } catch (err) { setError(errorMessage(err)); }
  };
  if (error && !data) return <p className="notice">{error}</p>;
  if (!data) return <p className="loading">Loading report…</p>;
  const stats = [
    ['Revenue (paid)', money(data.totalRevenue)], ['Paid payments', data.totalPayments], ['Customers', data.totalCustomers],
    ['Vehicles', `${data.availableVehicles} available of ${data.totalVehicles}`], ['Bookings', data.totalBookings],
    ['Pending', data.pendingBookings], ['Confirmed', data.confirmedBookings], ['Cancelled', data.cancelledBookings],
  ];
  const top = Math.max(1, ...data.monthlyRevenue.map((m) => Number(m.revenue)));
  return (
    <section>
      {error && <p className="notice">{error}</p>}
      <div className="stat-grid">{stats.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      <div className="admin-bar"><h2 className="section-title">Revenue by month</h2><button className="btn btn-small" onClick={download}><Download size={15} /> Download bookings (CSV)</button></div>
      {data.monthlyRevenue.length ? (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Month</th><th>Revenue</th><th></th></tr></thead><tbody>
          {data.monthlyRevenue.map((m) => <tr key={m.month}><td>{m.month}</td><td>{money(m.revenue)}</td><td className="bar-cell"><span style={{ width: `${Math.max(2, (Number(m.revenue) / top) * 100)}%` }} /></td></tr>)}
        </tbody></table></div>
      ) : <p className="loading">No paid payments yet.</p>}
    </section>
  );
}

function Bookings() {
  const [status, setStatus] = useState('');
  const list = useAdminList('/bookings', status ? { status } : undefined);
  const [notes, setNotes] = useState({});
  const decide = (b, next) => list.run(() => api.patch(`/bookings/${b.id}/status`, { status: next, admin_notes: notes[b.id] || '' }), `${b.booking_code} marked ${next}.`);
  return (
    <section>
      <div className="admin-bar"><span>{list.rows.length} booking{list.rows.length === 1 ? '' : 's'}</span>
        <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['pending', 'confirmed', 'rejected', 'cancelled', 'completed'].map((s) => <option key={s}>{s}</option>)}</select></div>
      <Messages list={list} />
      {list.loading ? <p className="loading">Loading bookings…</p> : !list.rows.length ? <p className="loading">No bookings found.</p> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Booking</th><th>Customer</th><th>Vehicle</th><th>Dates</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
          {list.rows.map((b) => {
            const open = ['pending', 'confirmed'].includes(b.status);
            return (
              <tr key={b.id}>
                <td>{b.booking_code}{b.customer_notes && <small className="cell-note">“{b.customer_notes}”</small>}</td>
                <td>{b.customer_name}<small className="cell-note">{b.customer_email}</small></td>
                <td>{b.vehicle_name}</td>
                <td>{formatDate(b.pickup_date)} → {formatDate(b.return_date)}<small className="cell-note">{b.rental_days} day{b.rental_days === 1 ? '' : 's'}</small></td>
                <td>{money(b.total_amount)}</td>
                <td><StatusPill value={b.status} />{b.admin_notes && <small className="cell-note">“{b.admin_notes}”</small>}</td>
                <td className="admin-row-actions">
                  {open ? (
                    <>
                      <input className="cell-input" placeholder="Note to customer (optional)" maxLength="1000" value={notes[b.id] || ''} onChange={(e) => setNotes({ ...notes, [b.id]: e.target.value })} />
                      <div>
                        {b.status === 'pending' && <button disabled={list.busy} onClick={() => decide(b, 'confirmed')}>Confirm</button>}
                        {b.status === 'confirmed' && <button disabled={list.busy} onClick={() => decide(b, 'completed')}>Complete</button>}
                        <button className="danger" disabled={list.busy} onClick={() => decide(b, 'rejected')}>Reject</button>
                      </div>
                    </>
                  ) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody></table></div>
      )}
    </section>
  );
}

function Payments() {
  const list = useAdminList('/payments');
  const update = (p, payment_status) => list.run(() => api.patch(`/payments/${p.id}/status`, { payment_status }), `${p.payment_reference} set to ${payment_status}.`);
  return (
    <section>
      <div className="admin-bar"><span>{list.rows.length} payment{list.rows.length === 1 ? '' : 's'}</span></div>
      <Messages list={list} />
      {list.loading ? <p className="loading">Loading payments…</p> : !list.rows.length ? <p className="loading">No payments yet.</p> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Reference</th><th>Booking</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead><tbody>
          {list.rows.map((p) => (
            <tr key={p.id}>
              <td>{p.payment_reference}{p.is_simulated ? <small className="cell-note">Demo payment</small> : null}</td>
              <td>{p.booking_code}</td><td>{methodLabel(p.payment_method)}</td><td>{money(p.amount)}</td><td>{formatDate(p.paid_at || p.created_at)}</td>
              <td><select className="admin-select" disabled={list.busy} value={p.payment_status} onChange={(e) => update(p, e.target.value)}>{['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s}>{s}</option>)}</select></td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  );
}

function Cancellations() {
  const list = useAdminList('/cancellations');
  const [drafts, setDrafts] = useState({});
  const draft = (id) => drafts[id] || { admin_response: '', refund_amount: '' };
  const edit = (id, field, value) => setDrafts({ ...drafts, [id]: { ...draft(id), [field]: value } });
  const review = (c, decision) => list.run(() => api.patch(`/cancellations/${c.id}/review`, { decision, admin_response: draft(c.id).admin_response, refund_amount: decision === 'approved' ? Number(draft(c.id).refund_amount) || 0 : 0 }), `Cancellation for ${c.booking_code} ${decision}.`);
  return (
    <section>
      <div className="admin-bar"><span>{list.rows.length} cancellation request{list.rows.length === 1 ? '' : 's'}</span></div>
      <Messages list={list} />
      {list.loading ? <p className="loading">Loading cancellations…</p> : !list.rows.length ? <p className="loading">No cancellation requests.</p> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Booking</th><th>Customer</th><th>Reason</th><th>Requested</th><th>Status</th><th></th></tr></thead><tbody>
          {list.rows.map((c) => (
            <tr key={c.id}>
              <td>{c.booking_code}<small className="cell-note">{money(c.total_amount)} · booking {c.booking_status}</small></td>
              <td>{c.customer_name}</td><td>{c.reason}</td><td>{formatDate(c.requested_at)}</td>
              <td><StatusPill value={c.cancellation_status} />{c.admin_response && <small className="cell-note">“{c.admin_response}”</small>}{Number(c.refund_amount) > 0 && <small className="cell-note">Refund {money(c.refund_amount)}</small>}</td>
              <td className="admin-row-actions">
                {c.cancellation_status === 'pending' ? (
                  <>
                    <input className="cell-input" placeholder="Reply to customer (optional)" maxLength="1000" value={draft(c.id).admin_response} onChange={(e) => edit(c.id, 'admin_response', e.target.value)} />
                    <input className="cell-input" type="number" min="0" step="any" placeholder="Refund amount (₹)" value={draft(c.id).refund_amount} onChange={(e) => edit(c.id, 'refund_amount', e.target.value)} />
                    <div><button disabled={list.busy} onClick={() => review(c, 'approved')}>Approve</button><button className="danger" disabled={list.busy} onClick={() => review(c, 'rejected')}>Reject</button></div>
                  </>
                ) : '—'}
              </td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  );
}

function Customers() {
  const [search, setSearch] = useState('');
  const list = useAdminList('/customers', search.trim() ? { search: search.trim() } : undefined);
  const update = (u, account_status) => list.run(() => api.patch(`/customers/${u.id}/status`, { account_status }), `${u.full_name} set to ${account_status}.`);
  return (
    <section>
      <div className="filters"><label className="searchbox"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" /></label></div>
      <Messages list={list} />
      {list.loading ? <p className="loading">Loading customers…</p> : !list.rows.length ? <p className="loading">No customers found.</p> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Phone</th><th>Joined</th><th>Account</th></tr></thead><tbody>
          {list.rows.map((u) => (
            <tr key={u.id}>
              <td>{u.full_name}<small className="cell-note">{u.email}</small></td><td>{u.phone || '—'}</td><td>{formatDate(u.created_at)}</td>
              <td><select className="admin-select" disabled={list.busy} value={u.account_status} onChange={(e) => update(u, e.target.value)}>{['active', 'inactive', 'suspended'].map((s) => <option key={s}>{s}</option>)}</select></td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  );
}

export default function Admin() {
  return (
    <main className="page-wrap wrap">
      <div className="page-hero"><p className="eyebrow">ADMINISTRATION</p><h1>Drivehaus <i>admin.</i></h1><p>Manage vehicles, bookings, payments, cancellations and customers.</p></div>
      <nav className="tabs">
        <NavLink end to="/admin">Overview</NavLink><NavLink to="/admin/bookings">Bookings</NavLink><NavLink to="/admin/vehicles">Vehicles</NavLink>
        <NavLink to="/admin/payments">Payments</NavLink><NavLink to="/admin/cancellations">Cancellations</NavLink><NavLink to="/admin/customers">Customers</NavLink>
      </nav>
      <Routes>
        <Route index element={<Overview />} /><Route path="bookings" element={<Bookings />} /><Route path="vehicles" element={<AdminVehicles />} />
        <Route path="payments" element={<Payments />} /><Route path="cancellations" element={<Cancellations />} /><Route path="customers" element={<Customers />} />
        <Route path="*" element={<p className="loading">Page not found.</p>} />
      </Routes>
    </main>
  );
}
