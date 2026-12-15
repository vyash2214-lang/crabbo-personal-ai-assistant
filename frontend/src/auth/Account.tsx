import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { Store } from '../hooks/useStore';
import { supabase } from './supabase';
import { signOut } from './sync';
export function Account({ s }: { s: Store }) {
  const [user, setUser] = useState<User>(), [password, setPassword] = useState(''), [word, setWord] = useState(''), [note, setNote] = useState('');
  useEffect(() => { supabase?.auth.getUser().then(({ data }) => setUser(data.user ?? undefined)); }, []);
  if (!supabase || !user) return null;
  function exportData() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ email: user!.email, ...s }, null, 2)], { type: 'application/json' })); a.download = 'crabbo-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="card grid gap-2">
      <b>Account</b><div>{user.email}</div><small>Created {new Date(user.created_at).toLocaleDateString()}</small>
      <input type="password" placeholder="New password (8+ characters)" aria-label="New password" value={password} onChange={e => setPassword(e.target.value)} />
      <button disabled={password.length < 8} onClick={async () => { const { error } = await supabase!.auth.updateUser({ password }); setNote(error ? error.message : 'Password changed.'); setPassword(''); }}>Change password</button>
      <button onClick={exportData}>Export my data</button>
      <button onClick={signOut}>Sign out</button>
      <input placeholder="Type DELETE to delete your account" aria-label="Confirm deletion" value={word} onChange={e => setWord(e.target.value)} />
      <button disabled={word !== 'DELETE'} onClick={async () => { const { error } = await supabase!.rpc('delete_my_account'); if (error) return setNote(error.message); Object.keys(localStorage).filter(k => k.startsWith('crabbo') && k.endsWith(user.id)).forEach(k => localStorage.removeItem(k)); await supabase!.auth.signOut({ scope: 'local' }); }}>Delete account permanently</button>
      {note && <p role="status">{note}</p>}
    </div>
  );
}
export function SyncStatus() {
  const [text, setText] = useState('');
  useEffect(() => { const on = (e: Event) => setText((e as CustomEvent).detail); addEventListener('crabbo-sync', on); return () => removeEventListener('crabbo-sync', on); }, []);
  return <small role="status">{text}</small>;
}
