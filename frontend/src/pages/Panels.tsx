import { useState } from 'react';
import { newChat, type Store, type Update } from '../hooks/useStore';
export const modes = ['Friendly', 'Playful', 'Roast'];
const dials = ['Friendliness', 'Humor', 'Sarcasm', 'Formality', 'Directness', 'Enthusiasm', 'Response length'];
type P = { s: Store; update: Update };
export function Setup({ update }: { update: Update }) {
  const [name, setName] = useState<string>((window as any).crabboName || ''), [purpose, setPurpose] = useState('Study'), [mode, setMode] = useState('Friendly');
  return (
    <div className="m-auto p-6 grid gap-3 w-full max-w-sm">
      <img src="/sprites/crab.svg" alt="" className="w-36 mx-auto" /><h2>Meet CRABBO</h2>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" aria-label="Your name" />
      <select value={purpose} onChange={e => setPurpose(e.target.value)} aria-label="Purpose">{['Study','Work','Writing','Productivity','Coding','Just chatting'].map(x => <option key={x}>{x}</option>)}</select>
      <select value={mode} onChange={e => setMode(e.target.value)} aria-label="Personality">{modes.map(x => <option key={x}>{x}</option>)}</select>
      <button className="on" onClick={() => name.trim() && update(d => { Object.assign(d, { name: name.trim(), purpose, mode }); })}>Start chatting</button>
    </div>
  );
}
function Adder({ label, onAdd }: { label: string; onAdd: (v: string) => void }) {
  const [v, set] = useState('');
  const add = () => { if (v.trim()) onAdd(v.trim()); set(''); };
  return <div className="row"><input className="grow" value={v} onChange={e => set(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder={label} aria-label={label} /><button className="on" onClick={add}>Add</button></div>;
}
export function Personality({ s, update }: P) {
  return <section><h2>Personality</h2>{dials.map((n, i) => <label key={n} className="row">{n}<input type="range" min="1" max="5" className="grow" value={s.dials[i]} onChange={e => update(d => { d.dials[i] = +e.target.value; })} /></label>)}</section>;
}
export function Memories({ s, update }: P) {
  return <section><h2>Memories</h2><label><input type="checkbox" checked={s.memOn} onChange={e => update(d => { d.memOn = e.target.checked; })} /> Use memory</label>
    <Adder label="New memory" onAdd={v => update(d => { d.memories.push(v); })} />
    {s.memories.map((m, i) => <div key={i} className="row"><span className="grow">{m}</span><button onClick={() => update(d => { d.memories.splice(i, 1); })}>Delete</button></div>)}</section>;
}
export function Todos({ s, update, onDone }: P & { onDone: () => void }) {
  return <section><h2>To-Do</h2><Adder label="New task" onAdd={v => update(d => { d.todos.push({ text: v, done: false }); })} />
    {s.todos.map((t, i) => <div key={i} className="row"><label className="grow"><input type="checkbox" checked={t.done} onChange={e => { const done = e.target.checked; update(d => { d.todos[i].done = done; }); if (done) onDone(); }} /> {t.text}</label><button onClick={() => update(d => { d.todos.splice(i, 1); })}>Delete</button></div>)}</section>;
}
export function Settings({ s, update }: P) {
  const [sure, setSure] = useState(false);
  return <section><h2>Settings</h2>
    <label>Your name <input value={s.name} onChange={e => update(d => { d.name = e.target.value || d.name; })} /></label>
    {(['anim','sound'] as const).map(k => <label key={k}><input type="checkbox" checked={s[k]} onChange={e => update(d => { d[k] = e.target.checked; })} /> {k === 'anim' ? 'Animations' : 'Sound effects'}</label>)}
    <label>Animation intensity <input type="range" min="0" max="2" step=".25" value={s.amp} onChange={e => update(d => { d.amp = +e.target.value; })} /></label>
    <small>Theme: black and orange. Saved in this browser.</small>
    <button onClick={() => { if (!sure) return setSure(true); setSure(false); update(d => { d.chats = [newChat()]; d.cur = 0; }); }}>{sure ? 'Tap again to clear' : 'Clear all conversations'}</button></section>;
}
