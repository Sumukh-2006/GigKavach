import { useEffect, useState } from 'react';
import { AlertCircle, Lock, Mail, PlayCircle, Shield } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { isServerUp, staff } from '../api/client';
import { recording } from '../api/recorded';
import { useSession } from '../hooks/useSession';

// Set only for the public demo, where the visitor password is meant to be known.
const VISITOR = import.meta.env.VITE_VISITOR_PASSWORD;
const FIELD = 'w-full pl-12 pr-4 py-3 rounded-xl !bg-gray-900/50 border !border-gray-600 !text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gigkavach-orange';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverUp, setServerUp] = useState(null);
  const session = useSession(staff);
  const go = useNavigate();
  useEffect(() => { isServerUp().then(setServerUp); }, []);
  if (session) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    setBusy(true); setError('');
    try { await staff.login('/auth/login', { email: form.get('email').trim(), password: form.get('password') }); } catch (err) { setError(err.message); setBusy(false); }
  };
  const visit = async () => {
    setBusy(true); setError('');
    try { await staff.login('/auth/login', { email: 'demo@gigkavach.local', password: VISITOR }); } catch (err) { setError(err.message); setBusy(false); }
  };
  const watch = async () => { try { await recording.start(); go('/dashboard'); } catch (err) { setError(err.message); } };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gigkavach-navy via-gigkavach-navy-light to-gigkavach-navy relative overflow-hidden py-8">
      <div className="absolute inset-0 opacity-10" aria-hidden><div className="absolute top-20 left-20 w-72 h-72 bg-gigkavach-orange rounded-full blur-3xl" /><div className="absolute bottom-20 right-20 w-96 h-96 bg-gigkavach-orange rounded-full blur-3xl" /></div>
      <div className="relative z-10 w-full max-w-md px-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-gigkavach-orange to-orange-600 shadow-2xl mb-6"><Shield className="w-10 h-10 text-white" aria-hidden /></div>
          <h1 className="text-3xl !text-white mb-2">GigKavach</h1>
          <p className="!text-gray-300 text-sm">Income protection for delivery workers when the city stops</p>
        </div>
        <div className="bg-gigkavach-surface/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-700/50 p-8 space-y-6">
          {serverUp === false && <p className="text-sm !text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">The live server is switched off right now. You can still watch a recorded run of the real system.</p>}
          {error && <div role="alert" className="flex items-center gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm"><AlertCircle className="w-5 h-5 shrink-0" aria-hidden />{error}</div>}
          <form onSubmit={submit} className="space-y-5">
            <div><label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">Email address</label><div className="relative"><Mail className="absolute left-4 top-3.5 w-5 h-5 text-gray-500" aria-hidden /><input id="email" name="email" type="email" required autoComplete="username" className={FIELD} /></div></div>
            <div><label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-2">Password</label><div className="relative"><Lock className="absolute left-4 top-3.5 w-5 h-5 text-gray-500" aria-hidden /><input id="password" name="password" type="password" required autoComplete="current-password" className={FIELD} /></div></div>
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-gigkavach-orange to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          {VISITOR && serverUp && <button type="button" onClick={visit} disabled={busy} className="w-full py-2.5 rounded-xl text-sm font-medium text-white border border-gigkavach-orange hover:bg-gigkavach-orange/10">Look around as a visitor</button>}
          <button type="button" onClick={watch} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm text-gray-200 border border-gray-600 hover:bg-white/5"><PlayCircle className="w-4 h-4" aria-hidden />Watch the recorded run</button>
          <p className="text-center text-sm !text-gray-400">Delivery worker? <Link to="/worker" className="text-gigkavach-orange hover:underline">Open your page</Link></p>
        </div>
      </div>
    </div>
  );
}
