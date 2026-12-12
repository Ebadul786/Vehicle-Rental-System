import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api, errorMessage } from '../../services/api.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({ token: params.get('token') || '', new_password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/reset-password', form);
      setDone(r.data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-visual">
        <p className="eyebrow light">DRIVEHAUS MEMBERSHIP</p>
        <h2>Back on<br /><i>the road.</i></h2>
        <p>Choose a new password to get back into your account.</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <p className="eyebrow">ACCOUNT ASSISTANCE</p>
        <h1>Set a new password</h1>
        {done ? (
          <>
            <p className="form-success">{done}</p>
            <Link className="btn auth-submit" to="/login">Sign in <ArrowRight size={17} /></Link>
          </>
        ) : (
          <>
            <p className="auth-sub">Enter the reset code you received and your new password.</p>
            <label>Reset code<input required name="token" value={form.token} onChange={change} /></label>
            <label>New password<input required type="password" minLength="8" maxLength="72" name="new_password" value={form.new_password} onChange={change} /></label>
            {error && <p className="form-error">{error}</p>}
            <button className="btn auth-submit" disabled={busy}>{busy ? 'Please wait…' : 'Reset password'} <ArrowRight size={17} /></button>
            <p className="auth-switch">Remembered it? <Link to="/login">Sign in</Link></p>
          </>
        )}
      </form>
    </main>
  );
}
