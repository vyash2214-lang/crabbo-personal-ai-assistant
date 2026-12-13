import { useEffect, useRef, useState } from 'react';
import type { Store, Update } from '../hooks/useStore';
import type { useMascot } from '../mascot/useMascot';
import { Crab } from '../mascot/Crab';
import { ask } from '../services/api';
export function Voice({ s, update, mascot }: { s: Store; update: Update; mascot: ReturnType<typeof useMascot> }) {
  const { mood, act } = mascot;
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const [phase, setPhase] = useState('Off'), [note, setNote] = useState(''), [muted, setMuted] = useState(false), [rate, setRate] = useState(1), [voice, setVoice] = useState(''), [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const on = useRef(false), mute = useRef(false), turn = useRef(0), rec = useRef<any>(null), abort = useRef<AbortController>(undefined);
  const latest = useRef({ s, rate, voice }); latest.current = { s, rate, voice };
  const halt = () => { turn.current++; abort.current?.abort(); const r = rec.current; rec.current = null; r?.abort(); window.speechSynthesis?.cancel(); };
  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis?.getVoices() ?? []); load();
    window.speechSynthesis?.addEventListener('voiceschanged', load);
    return () => { on.current = false; halt(); window.speechSynthesis?.removeEventListener('voiceschanged', load); act('idle', 0, true); };
  }, []);
  function end() { on.current = false; halt(); setPhase('Off'); act('greet', 2200, true); }
  function listen() {
    if (!on.current) return;
    if (mute.current) { setPhase('Muted'); act('idle', 0, true); return; }
    const r = new SR(); let heard = '';
    rec.current = r;
    r.onresult = (e: any) => { heard = e.results[0][0].transcript; };
    r.onerror = (e: any) => { if (['not-allowed','service-not-allowed','audio-capture','network'].includes(e.error)) { end(); setNote(e.error === 'network' ? 'The speech service is unreachable. Use text chat.' : 'Microphone unavailable. Allow access in your browser, or use text chat.'); } };
    r.onend = () => { if (rec.current !== r) return; rec.current = null; heard ? answer(heard) : setTimeout(() => { if (on.current && !rec.current) listen(); }, 300); };
    r.start(); setPhase('Listening'); act('listen', 0, true);
  }
  async function answer(q: string) {
    const id = ++turn.current, { s } = latest.current, chat = s.chats[s.cur];
    setPhase('Thinking'); setNote(`You: ${q}`); act('think', 0, true);
    const user = { role: 'user' as const, content: q, t: Date.now() };
    try {
      abort.current = new AbortController();
      const raw = await ask({ messages: [...chat.msgs, user], name: s.name, purpose: s.purpose, mode: s.mode, dials: s.dials, todos: s.todos, memories: s.memOn ? s.memories : [] }, abort.current.signal, () => {});
      if (id !== turn.current) return;
      const text = raw.replace(/\[\[[^\]]*\]\]/g, '').trim();
      update(d => { d.chats.find(c => c.id === chat.id)?.msgs.push(user, { role: 'assistant', content: text, t: Date.now() }); });
      const u = new SpeechSynthesisUtterance(text.replace(/[*`#]/g, ''));
      u.rate = latest.current.rate; u.voice = window.speechSynthesis.getVoices().find(v => v.name === latest.current.voice) ?? null;
      u.onend = u.onerror = () => { if (id === turn.current) listen(); };
      setPhase('Speaking'); setNote(text); act('talk', 0, true); window.speechSynthesis.speak(u);
    } catch (e) { if (id === turn.current) { end(); setNote((e as Error).message); } }
  }
  return (
    <section className="items-center text-center">
      <h2>Talk to CRABBO</h2>
      <Crab mood={mood} amp={s.amp} onClick={() => {}} onDouble={() => {}} />
      <p role="status">{phase}</p><p className="out">{note}</p>
      {!SR || !window.speechSynthesis ? <p>Voice isn’t supported in this browser. Try Chrome or Edge, or use text chat.</p> : (
        <div className="row justify-center">
          <button className="on" onClick={() => { if (on.current) return end(); on.current = true; setNote(''); listen(); }}>{phase === 'Off' ? 'Start voice' : 'End voice'}</button>
          <button disabled={phase === 'Off'} onClick={() => { mute.current = !muted; setMuted(!muted); if (phase === 'Listening' || phase === 'Muted') { halt(); listen(); } }}>{muted ? 'Unmute' : 'Mute'}</button>
          <button disabled={phase !== 'Speaking' && phase !== 'Thinking'} onClick={() => { halt(); setPhase('Interrupted'); act('confused', 900, true); setTimeout(() => { if (on.current && !rec.current) listen(); }, 900); }}>Interrupt</button>
          <label>Speed <input type="range" min=".7" max="1.5" step=".1" value={rate} onChange={e => setRate(+e.target.value)} /></label>
          <select value={voice} onChange={e => setVoice(e.target.value)} aria-label="Voice"><option value="">Default voice</option>{voices.map(v => <option key={v.name}>{v.name}</option>)}</select>
        </div>
      )}
    </section>
  );
}
