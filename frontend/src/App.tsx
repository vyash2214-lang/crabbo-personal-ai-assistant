import { useState } from 'react';
import { useStore } from './hooks/useStore';
import { useMascot } from './mascot/useMascot';
import { Chat } from './chat/Chat';
import { Setup, Personality, Memories, Todos, Settings, modes } from './pages/Panels';
import { Voice } from './voice/Voice';
import { Tools } from './pages/Tools';
import { Mail } from './mail/Mail';
import { Agent, Activity } from './agent/Agent';
const pages = ['Chat', 'Agent', 'Activity', 'Mail', 'Voice', 'Tools', 'Personality', 'Memories', 'To-Do', 'Settings'];
// Mail needs the local server, so it is hidden online.
const online = !['localhost', '127.0.0.1'].includes(location.hostname);
import { supabase } from './auth/supabase';
import { signOut } from './auth/sync';
import { Account, SyncStatus } from './auth/Account';
export default function App() {
  const [s, update] = useStore();
  const mascot = useMascot(s.sound);
  const [page, setPage] = useState(() => location.search.includes('mail=') ? 'Mail' : 'Chat'), [nav, setNav] = useState(''), [busy, setBusy] = useState(false);
  if (!s.name) return <Setup update={update} />;
  const go = (p: string) => { setPage(p); setNav(''); };
  return (
    <div id="app" className={`${nav} ${s.anim ? '' : 'still'}`}>
      <nav><div className="logo text-3xl">CRABBO</div><small>Your AI companion.</small>
        {pages.filter(p => !online || p !== 'Mail').map(p => <button key={p} className={p === page ? 'on' : ''} onClick={() => go(p)}>{p}</button>)}
        <div className="mt-auto">{s.name}{supabase ? <><SyncStatus /><button onClick={signOut}>Sign out</button></> : <small>Local build. API usage is billed by your provider.</small>}</div></nav>
      <main>
        <header><button aria-label="Toggle menu" onClick={() => setNav(n => n ? '' : matchMedia('(max-width:700px)').matches ? 'open' : 'shut')}>☰</button>
          <select value={s.mode} aria-label="Personality" onChange={e => { const mode = e.target.value; update(d => { d.mode = mode; }); mascot.act('greet'); }}>{modes.map(m => <option key={m}>{m}</option>)}</select>
          <small className="grow">{busy ? 'Thinking' : 'Ready'}</small><button onClick={() => go('Settings')}>Settings</button></header>
        <div hidden={page !== 'Chat'} className="flex-1 min-h-0 flex flex-col"><Chat s={s} update={update} mascot={mascot} setBusy={setBusy} /></div>
        {page === 'Mail' && <Mail s={s} update={update} mascot={mascot} />}
        <div hidden={page !== 'Agent'} className="flex-1 min-h-0 flex flex-col"><Agent s={s} update={update} mascot={mascot} /></div>
        {page === 'Activity' && <Activity s={s} update={update} />}
        {page === 'Voice' && <Voice s={s} update={update} mascot={mascot} />}
        {page === 'Tools' && <Tools s={s} update={update} onChat={() => go('Chat')} />}
        {page === 'Personality' && <Personality s={s} update={update} />}
        {page === 'Memories' && <Memories s={s} update={update} />}
        {page === 'To-Do' && <Todos s={s} update={update} onDone={() => { go('Chat'); mascot.act('celebrate'); }} />}
        {page === 'Settings' && <div className="px-3 overflow-auto max-h-[50%] shrink-0"><Account s={s} /></div>}
        {page === 'Settings' && <Settings s={s} update={update} />}
      </main>
    </div>
  );
}
