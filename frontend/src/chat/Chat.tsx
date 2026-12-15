import { useEffect, useRef, useState } from 'react';
import { newChat, type Msg, type Store, type Update } from '../hooks/useStore';
import { useMascot, states, type Mood } from '../mascot/useMascot';
import { Crab } from '../mascot/Crab';
import { Markdown } from './Markdown';
import { ask } from '../services/api';
import { readFile, accept, type Attachment } from './files';
const clean = (t: string) => t.replace(/\[\[[^\]]*\]?\]?/g, '').replace(/\[$/, '').trim();
export function Chat({ s, update, mascot, setBusy }: { s: Store; update: Update; mascot: ReturnType<typeof useMascot>; setBusy: (b: boolean) => void }) {
  const { mood, act } = mascot;
  const chat = s.chats[s.cur] ?? s.chats[0];
  const [input, setInput] = useState(''), [open, setOpen] = useState(false), [live, setLive] = useState<string | null>(null), [error, setError] = useState(''), [sure, setSure] = useState(false);
  const stop = useRef<AbortController>(undefined);
  const log = useRef<HTMLDivElement>(null);
  const busy = live !== null;
  const [files, setFiles] = useState<Attachment[]>([]), [web, setWeb] = useState(false), [reading, setReading] = useState(false);
  const images = useRef(new Map<number, string[]>());
  async function addFiles(list: FileList | null) {
    for (const f of [...(list ?? [])].slice(0, 3)) {
      setReading(true); setError('');
      try { const a = await readFile(f); setFiles(x => [...x, a].slice(-3)); act('happy'); } catch (e) { setError((e as Error).message); }
      setReading(false);
    }
  }
  useEffect(() => { if (log.current) log.current.scrollTop = 1e9; }, [chat.msgs.length, chat.id]);
  useEffect(() => { const el = log.current; if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = 1e9; }, [live]);
  async function reply(msgs: Msg[]) {
    const id = chat.id, ctl = (stop.current = new AbortController());
    let text = '', next: Mood = 'idle', sources: Msg['sources'] = [];
    const lastImage = [...msgs].reverse().find(m => images.current.has(m.t));
    const untrusted = web || msgs.some(m => m.context || images.current.has(m.t));
    setLive(''); setBusy(true); setError('');
    act('listen', 0, true); // notices the message, then starts thinking
    const thinking = setTimeout(() => act(web ? 'curious' : 'think', 0, true), 600);
    try {
      text = await ask({ web, messages: msgs.map(m => ({ role: m.role, content: m.context ? `${m.content}\n\n${m.context}` : m.content, images: m === lastImage ? images.current.get(m.t) : undefined })), name: s.name, purpose: s.purpose, mode: s.mode, dials: s.dials, todos: s.todos, memories: s.memOn ? s.memories : [] }, ctl.signal, t => { text = t; setLive(t); }, x => { sources = x; });
      const tag = text.match(/\[\[(\w+)\]\]\s*$/)?.[1] as Mood; if (states.includes(tag)) next = tag;
    } catch (e) { next = 'confused'; setError(ctl.signal.aborted ? 'Stopped.' : (e as Error).message); }
    update(d => {
      const c = d.chats.find(c => c.id === id); if (!c) return;
      if (clean(text)) c.msgs.push({ role: 'assistant', content: clean(text), t: Date.now(), sources });
      if (!ctl.signal.aborted && !untrusted) for (const m of text.matchAll(/\[\[todo:([^\]]+)\]\]/g)) d.todos.push({ text: m[1], done: false });
    });
    clearTimeout(thinking);
    if (ctl.signal.aborted) next = 'idle';
    else if (next !== 'confused' && web) next = 'celebrate';
    else if (next === 'idle') next = 'happy';
    setLive(null); setBusy(false); act(next, 2500, true);
  }
  function send() {
    const q = input.trim() || (files.length ? 'Summarize the attachment.' : ''); if (!q || busy || reading) return;
    const t = Date.now(), pics = files.flatMap(f => f.image ? [f.image] : []);
    if (pics.length) images.current.set(t, pics);
    const context = files.filter(f => f.text).map(f => `<document name="${f.name}">\n${f.text}\n</document>`).join('\n') || undefined;
    const msgs: Msg[] = [...chat.msgs, { role: 'user', content: files.length ? `${q}\n📎 ${files.map(f => f.name).join(', ')}` : q, context, t }];
    update(d => { const c = d.chats[d.cur]; if (!c.msgs.length) c.title = q.slice(0, 30); c.msgs = msgs; });
    setInput(''); setFiles([]); reply(msgs);
  }
  function regenerate() {
    const msgs = chat.msgs.at(-1)?.role === 'assistant' ? chat.msgs.slice(0, -1) : chat.msgs;
    update(d => { d.chats[d.cur].msgs = msgs; }); reply(msgs);
  }
  return (
    <section id="chat" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
      <div className="row">
        <select className="grow" disabled={busy} value={s.cur} onChange={e => update(d => { d.cur = +e.target.value; })} aria-label="Conversation">{s.chats.map((c, i) => <option key={c.id} value={i}>{c.title}</option>)}</select>
        <button disabled={busy} onClick={() => { update(d => { d.chats.unshift(newChat()); d.cur = 0; }); act('greet'); }}>New chat</button>
        <input className="grow" value={chat.title} onChange={e => update(d => { d.chats[d.cur].title = e.target.value; })} aria-label="Conversation name" />
        <button disabled={busy} onClick={() => { if (!sure) return setSure(true); setSure(false); update(d => { d.chats.splice(d.cur, 1); d.cur = 0; if (!d.chats.length) d.chats = [newChat()]; }); }} onBlur={() => setSure(false)}>{sure ? 'Tap again' : 'Delete'}</button>
      </div>
      <div id="log" ref={log} aria-live="polite">
        <div className="m">Hi {s.name}! What are we working on?</div>
        {chat.msgs.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'm u' : 'm'}>
            <Markdown text={m.content} />
            {m.sources?.map((x, n) => <small key={x.url}>[{n + 1}] <a href={x.url} target="_blank" rel="noreferrer">{x.title}</a></small>)}
            <small>{new Date(m.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{m.role === 'assistant' && <button onClick={() => navigator.clipboard.writeText(m.content).catch(() => setError('Copy failed. Select the text instead.'))}>Copy</button>}</small>
          </div>
        ))}
        {busy && <div className="m"><Markdown text={clean(live) || (web ? 'Searching the web...' : '...')} /></div>}
      </div>
      {error && <small role="alert">{error}</small>}
      {!busy && chat.msgs.length > 0 && <button className="self-start" onClick={regenerate}>Regenerate</button>}
      <Crab roam mood={mood} amp={s.amp} onClick={() => { setOpen(true); act('surprised', 600); setTimeout(() => act((['happy','laugh','greet'] as const)[Math.random() * 3 | 0]), 600); }} onDouble={() => act('dance', 3500)} />
      <div className="row">
        {files.map((f, i) => <button key={i} onClick={() => setFiles(x => x.filter((_, n) => n !== i))} aria-label={`Remove ${f.name}`}>{f.image && <img src={f.image} alt="" className="inline h-8 mr-1" />}{f.name} ✕</button>)}
        {reading && <small>Reading file...</small>}
        <label><input type="checkbox" checked={web} onChange={e => setWeb(e.target.checked)} /> Search the web</label>
      </div>
      {(open || chat.msgs.length > 0 || files.length > 0) ? (
        <div id="bubble">
          <label className="attach" aria-label="Attach files">📎<input type="file" multiple hidden accept={accept} onChange={e => { addFiles(e.target.files); e.target.value = ''; }} /></label>
          <input id="msg" autoFocus value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && send()} placeholder="Ask me anything..." aria-label="Message" />
          <button className="on" onClick={busy ? () => stop.current?.abort() : send}>{busy ? 'Stop' : 'Send'}</button>
        </div>
      ) : <small>Click me to ask something</small>}
    </section>
  );
}
