import { useRef, useState } from 'react';
import type { Run, Store, Update } from '../hooks/useStore';
import type { useMascot } from '../mascot/useMascot';
import { Crab } from '../mascot/Crab';
import { Markdown } from '../chat/Markdown';
import { ask } from '../services/api';
import { tools } from './tools';
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const available = () => Object.entries(tools).filter(([, t]) => local || !t.local);
export function Agent({ s, update, mascot }: { s: Store; update: Update; mascot: ReturnType<typeof useMascot> }) {
  const [goal, setGoal] = useState(''), [busy, setBusy] = useState(false), [readOnly, setReadOnly] = useState(false), [note, setNote] = useState('');
  const latest = useRef(s); latest.current = s;
  const abort = useRef<AbortController>(undefined);
  const run = s.runs[0];
  const patch = (id: number, fn: (r: Run) => void) => update(d => { const r = d.runs.find(r => r.id === id); if (r) fn(r); });
  async function plan() {
    if (!goal.trim() || busy) return;
    setBusy(true); setNote(''); abort.current = new AbortController(); mascot.act('think', 0, true);
    try {
      const list = available().filter(([, t]) => !readOnly || !t.write).map(([n, t]) => `${n}(${Object.keys(t.args).join(', ')}): ${t.description}`).join('\n');
      const reply = await ask({ mode: 'Friendly', messages: [{ role: 'user', content: `Plan how to reach the objective using only these tools:\n${list}\nTasks: ${s.todos.map(t => t.text).join('; ') || 'none'}\nToday: ${new Date().toDateString()}\nReply with JSON only, no tags: [{"tool":"name","args":{},"why":"short reason"}], at most 8 steps. Use "{{1}}" in an argument to insert the result of step 1. Return [] if the tools cannot do it.\nObjective: ${goal}` }] }, abort.current.signal, () => {});
      const raw = JSON.parse(reply.slice(reply.indexOf('['), reply.replace(/\[\[[^\]]*\]\]\s*$/, '').lastIndexOf(']') + 1));
      const allowed = new Set(available().filter(([, t]) => !readOnly || !t.write).map(([n]) => n));
      const steps = raw.slice(0, 8).map((x: any) => {
        if (!allowed.has(x.tool)) throw new Error('The plan used a tool that isn’t allowed.');
        return { tool: x.tool, why: String(x.why ?? ''), status: 'pending', args: Object.fromEntries(Object.keys(tools[x.tool].args).map(k => [k, String(x.args?.[k] ?? '')])) };
      });
      if (!steps.length) throw new Error('My tools can’t do that yet.');
      const r: Run = { id: Date.now(), goal, status: 'ready', at: new Date().toISOString(), steps, report: '' };
      update(d => { d.runs = [r, ...d.runs].slice(0, 30); }); setGoal(''); mascot.act('happy', 1500, true);
    } catch (e) { setNote(e instanceof SyntaxError ? 'I couldn’t make a valid plan. Try rephrasing.' : (e as Error).message); mascot.act('confused', 2500, true); }
    setBusy(false);
  }
  // approved: the index of the one step the user has just allowed
  async function execute(start: Run, approved = -1) {
    if (busy) return;
    setBusy(true); setNote(''); const ctl = (abort.current = new AbortController()), id = start.id;
    const steps = start.steps.map(x => ({ ...x }));
    const commit = (status: Run['status'], report?: string) => patch(id, r => { r.status = status; r.steps = steps.map(x => ({ ...x })); if (report !== undefined) r.report = report; });
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i], tool = tools[step.tool];
      if (step.status === 'done') continue;
      if (ctl.signal.aborted) { commit('cancelled'); setBusy(false); return; }
      const args = Object.fromEntries(Object.entries(step.args).map(([k, v]) => [k, v.replace(/\{\{(\d+)\}\}/g, (_, n) => steps[n - 1]?.result ?? '')]));
      step.args = args;
      if (tool.write && i !== approved) { step.status = 'awaiting approval'; commit('awaiting approval'); setBusy(false); mascot.act('curious', 2500, true); return; }
      step.status = 'running'; commit('running'); mascot.act(step.tool === 'web_research' ? 'curious' : 'think', 0, true);
      try {
        for (let attempt = 1; ; attempt++) {
          try { step.result = (await tool.run(args, { get: () => latest.current, update, signal: ctl.signal })).slice(0, 6000); break; }
          catch (e) { if (tool.write || attempt > 1 || ctl.signal.aborted) throw e; } // only reads are retried
        }
        step.status = 'done';
      } catch (e) {
        step.status = ctl.signal.aborted ? 'pending' : 'failed'; step.result = (e as Error).message;
        commit(ctl.signal.aborted ? 'cancelled' : 'failed'); setBusy(false); mascot.act('confused', 2500, true); return;
      }
    }
    // The report is built from real tool results, not written by the model.
    commit('completed', steps.map((x, i) => `### ${i + 1}. ${x.why || x.tool}\n${x.result}`).join('\n\n'));
    setBusy(false); mascot.act('celebrate', 2500, true);
  }
  const stopped = run && !busy && (run.status === 'running' || run.status === 'failed' || run.status === 'cancelled');
  const waiting = run?.status === 'awaiting approval' ? run.steps.findIndex(x => x.status === 'awaiting approval') : -1;
  return (
    <section>
      <div className="row"><h2 className="grow">Agent Mode</h2><Crab mood={mascot.mood} amp={s.amp} onClick={() => mascot.act('happy')} onDouble={() => mascot.act('dance', 3000)} /></div>
      <textarea value={goal} onChange={e => setGoal(e.target.value)} placeholder="Give me a goal, e.g. “Look at my tasks and write a plan for this week, then add the first step as a task.”" aria-label="Objective" />
      <div className="row"><button className="on" disabled={busy} onClick={plan}>Make a plan</button><label><input type="checkbox" checked={readOnly} onChange={e => setReadOnly(e.target.checked)} /> Read only</label>
        {busy && <button onClick={() => abort.current?.abort()}>Cancel</button>}</div>
      {note && <p role="alert">{note}</p>}
      {run && <div className="card grid gap-2"><b>{run.goal}</b><small>Status: {busy ? run.status === 'ready' ? 'starting' : run.status : run.status === 'running' ? 'interrupted' : run.status}</small>
        {run.steps.map((x, i) => <div key={i} className="card"><b>{i + 1}. {x.tool}</b> · {x.status}<small>{x.why}</small>
          {Object.entries(x.args).map(([k, v]) => <div key={k} className="out">{k}: {v}</div>)}
          {x.result && <details><summary>Result</summary><div className="out">{x.result}</div></details>}</div>)}
        {run.status === 'ready' && <button className="on" disabled={busy} onClick={() => execute(run)}>Run plan</button>}
        {waiting >= 0 && <div className="row"><b className="grow">Allow step {waiting + 1}? Check the details above.</b><button className="on" disabled={busy} onClick={() => execute(run, waiting)}>Approve</button><button onClick={() => patch(run.id, r => { r.status = 'cancelled'; r.steps[waiting].status = 'pending'; })}>Reject</button></div>}
        {stopped && <button onClick={() => execute(run)}>Resume</button>}
        {run.report && <div className="m"><Markdown text={run.report} /></div>}
      </div>}
    </section>
  );
}
export function Activity({ s, update }: { s: Store; update: Update }) {
  const [filter, setFilter] = useState('all');
  const runs = s.runs.filter(r => filter === 'all' || r.status === filter);
  return <section><h2>Activity Centre</h2>
    <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Status">{['all','completed','failed','awaiting approval','cancelled'].map(x => <option key={x}>{x}</option>)}</select>
    {runs.map(r => <details key={r.id} className="card"><summary>{new Date(r.at).toLocaleString()} · {r.status} · {r.goal}</summary>{r.steps.map((x, i) => <div key={i} className="out">{i + 1}. {x.tool}: {x.status}{x.result ? `\n${x.result.slice(0, 300)}` : ''}</div>)}</details>)}
    {!runs.length && <p>No agent runs yet.</p>}
    {s.runs.length > 0 && <button onClick={() => { if (confirm('Clear agent history?')) update(d => { d.runs = []; }); }}>Clear history</button>}
  </section>;
}
