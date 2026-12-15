import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import App from '../App';
import { supabase } from './supabase';
import { load, start } from './sync';
function Synced({ session }: { session: Session }) {
  const [ready, setReady] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let stop = () => {}, live = true;
    load(session.user.id).then(() => { if (live) { setReady(true); stop = start(); } }, e => setError(e.message));
    return () => { live = false; stop(); };
  }, [session.user.id]);
  if (!ready) return <p className="m-auto p-6">{error || 'Loading your CRABBO...'}</p>;
  (window as any).crabboUser = session.user.id; (window as any).crabboName = session.user.user_metadata.full_name ?? '';
  return <App />;
}
const titles = { login: 'Welcome back', signup: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password' };
export function Gate() {
  const [session, setSession] = useState<Session | null>(), [view, setView] = useState<keyof typeof titles>('login');
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' }), [show, setShow] = useState(false), [agree, setAgree] = useState(false), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => { setSession(s); if (event === 'PASSWORD_RECOVERY') setView('reset'); });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!supabase) return ['localhost', '127.0.0.1'].includes(location.hostname) ? <App /> : <p className="p-6">Sign-in isn’t set up yet.</p>;
  if (session === undefined) return <p className="m-auto p-6">Loading...</p>;
  if (session && view !== 'reset') return <Synced key={session.user.id} session={session} />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const go = (v: keyof typeof titles) => { setView(v); setNote(''); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setNote('');
    if ((view === 'signup' || view === 'reset') && (f.password !== f.confirm || !/(?=.*[A-Za-z])(?=.*\d).{8,}/.test(f.password))) return setNote('Passwords must match and have 8+ characters with a letter and a number.');
    setBusy(true);
    const auth = supabase!.auth, options = { emailRedirectTo: location.origin, data: { full_name: f.name.trim() } };
    const { data, error }: any = view === 'login' ? await auth.signInWithPassword({ email: f.email, password: f.password })
      : view === 'signup' ? await auth.signUp({ email: f.email, password: f.password, options })
      : view === 'forgot' ? await auth.resetPasswordForEmail(f.email, { redirectTo: location.origin })
      : await auth.updateUser({ password: f.password });
    setBusy(false);
    if (error) return setNote(error.message);
    if (view === 'signup' && !data.session) setNote('Check your email to continue. If you already have an account, log in instead.');
    if (view === 'forgot') setNote('If that account exists, a reset link is on its way.');
    if (view === 'reset') go('login');
  }
  const password = (k: 'password' | 'confirm', label: string) => <input type={show ? 'text' : 'password'} required autoComplete={view === 'login' ? 'current-password' : 'new-password'} placeholder={label} aria-label={label} value={f[k]} onChange={set(k)} />;
  return (
    <form onSubmit={submit} className="m-auto p-6 grid gap-3 w-full max-w-sm overflow-auto max-h-full">
      <img src="/sprites/crab.svg" alt="CRABBO" className="w-32 mx-auto" /><h2>{titles[view]}</h2>
      <small>Your AI companion. Your personality. Your productivity.</small>
      {view === 'signup' && <input required placeholder="Full name" aria-label="Full name" autoComplete="name" value={f.name} onChange={set('name')} />}
      {view !== 'reset' && <input type="email" required placeholder="Email" aria-label="Email" autoComplete="email" value={f.email} onChange={set('email')} />}
      {view !== 'forgot' && password('password', 'Password')}
      {(view === 'signup' || view === 'reset') && password('confirm', 'Confirm password')}
      {view !== 'forgot' && <label><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show password</label>}
      {view === 'signup' && <label><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)} /> I accept the <a href="/terms.html" target="_blank">Terms</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a></label>}
      <button className="on" disabled={busy}>{busy ? 'Please wait...' : { login: 'Sign In', signup: 'Create Account', forgot: 'Send reset link', reset: 'Save password' }[view]}</button>
      {note && <p role="alert">{note}</p>}
      {view === 'login' && import.meta.env.VITE_GOOGLE_LOGIN === 'true' && <button type="button" onClick={() => supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>Continue with Google</button>}
      {view === 'login' && <><button type="button" onClick={() => go('forgot')}>Forgot password?</button><button type="button" onClick={() => go('signup')}>Create Account</button></>}
      {(view === 'signup' || view === 'forgot') && <button type="button" onClick={() => go('login')}>Back to sign in</button>}
    </form>
  );
}
