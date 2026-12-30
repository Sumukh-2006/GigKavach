import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { isServerUp, staff } from '../api/client';
import { recording } from '../api/recorded';
import { useSession } from '../hooks/useSession';
import { Rider } from '../story/Street';
import './login.css';

const Window = lazy(() => import('../story/Window'));
// Set only for the public demo, where the visitor password is meant to be known.
const VISITOR = import.meta.env.VITE_VISITOR_PASSWORD;

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mood, setMood] = useState('storm');
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const [serverUp, setServerUp] = useState(null);
  const timer = useRef(0);
  const session = useSession(staff);
  const go = useNavigate();
  useEffect(() => { isServerUp().then(setServerUp); return () => clearTimeout(timer.current); }, []);
  if (session && !busy) return <Navigate to="/dashboard" replace />;

  const enter = async (email, password) => {
    clearTimeout(timer.current); setBusy(true); setError(''); setMood('storm');
    try {
      await staff.login('/auth/login', { email, password }); setMood('clear');
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      timer.current = setTimeout(() => go('/dashboard', { replace: true }), calm ? 0 : 700); // long enough to see the storm pass
    } catch (err) { setError(err.message); setMood('wrong'); setBusy(false); timer.current = setTimeout(() => setMood('storm'), 700); }
  };
  const submit = (e) => { e.preventDefault(); const form = new FormData(e.target); enter(form.get('email').trim(), form.get('password')); };
  const watch = async () => { try { await recording.start(); go('/dashboard'); } catch (err) { setError(err.message); } };

  return (
    <div className="lg" data-mood={mood}>
      <Suspense fallback={null}><Window mood={mood} /></Suspense>
      <svg className="lg-rider" viewBox="496 312 232 194" aria-hidden="true"><Rider /></svg>
      <Link to="/" className="lg-logo"><svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 1Q29 6 37 7 39 32 20 45 1 32 3 7 11 6 20 1Z" fill="#16be85" /><path d="M12 23l6 6 11-13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>GigKavach</Link>
      <main className="lg-desk">
        <h1>Sign in</h1>
        <p className="lg-for">For the team that runs the cover: watch the weather, check claims and follow every payout.</p>
        {serverUp === false && <p className="lg-note">The live server is switched off right now. You can still watch a recorded run of the real system.</p>}
        {error && <p role="alert" className="lg-note lg-wrong">{error}</p>}
        <form onSubmit={submit} className="lg-form">
          <div><label htmlFor="email">Email address</label><input id="email" name="email" type="email" required autoComplete="username" /></div>
          <div><label htmlFor="password">Password</label>
            <div className="lg-secret"><input id="password" name="password" type={shown ? 'text' : 'password'} required autoComplete="current-password" onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)} onBlur={() => setCaps(false)} />
              <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button></div>
            {caps && <p className="lg-caps">Caps Lock is on.</p>}</div>
          <button type="submit" disabled={busy} className="lg-go">{mood === 'clear' ? 'Opening the dashboard' : busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="lg-more">
          {VISITOR && serverUp && <button type="button" onClick={() => enter('demo@gigkavach.local', VISITOR)} disabled={busy}>Look around as a visitor</button>}
          <button type="button" onClick={watch}>Watch the recorded run</button>
          <Link to="/worker">Delivery worker? Open your page</Link>
        </div>
      </main>
    </div>
  );
}
