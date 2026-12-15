import { useEffect, useRef, useState } from 'react';
import { parts } from './sprite';
import type { Mood } from './useMascot';
const fx: Partial<Record<Mood,string>> = { think: '...', confused: '?', sleep: 'Z z', celebrate: '✦ ✧ ✦', laugh: 'ha!', curious: '?', surprised: '!' };
export function Crab({ mood, amp, onClick, onDouble, roam }: { mood: Mood; amp: number; onClick: () => void; onDouble: () => void; roam?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const eyes = useRef<SVGGElement>(null), stage = useRef<HTMLDivElement>(null), current = useRef(mood), clicks = useRef<number[]>([]);
  const [grumpy, setGrumpy] = useState(false);
  // His regular spot is x = 0. He only wanders after IDLE_MS without a message.
  const IDLE_MS = 45_000, lastSent = useRef(Date.now()), arrive = useRef(0), homing = useRef(false);
  const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!stage.current?.closest('.still') || document.hidden || !stage.current?.offsetParent;
  const position = () => new DOMMatrix(getComputedStyle(ref.current!).transform).m41;
  function walk(to: number, speed: number, home = false) {
    const el = stage.current!, pet = ref.current!, from = position(), seconds = isStill() ? 0 : Math.abs(to - from) / speed;
    clearTimeout(arrive.current); halt(); homing.current = home && seconds > 0;
    pet.style.transition = seconds ? `transform ${seconds}s linear` : 'none'; pet.style.transform = `translateX(${to}px)`;
    if (!seconds) return;
    el.classList.add('walking', ...(home ? ['hurry'] : [])); gaze(to > from ? .9 : -.9, 0);
    arrive.current = window.setTimeout(() => { homing.current = false; halt(); }, seconds * 1000);
  }
  current.current = mood;
  const gaze = (x: number, y: number) => { if (eyes.current) eyes.current.style.transform = `translate(${x}px, ${y}px)`; };
  useEffect(() => {
    let pointer: number | null = null, lastMove = 0;
    const timers: Record<string, number> = {};
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!stage.current?.closest('.still') || document.hidden || !stage.current?.offsetParent;
    const every = (name: string, min: number, max: number, fn: () => void) => { const run = () => { timers[name] = window.setTimeout(() => { fn(); run(); }, min + Math.random() * (max - min)); }; run(); };
    const move = (e: PointerEvent) => {
      const r = ref.current!.getBoundingClientRect(), dx = e.clientX - r.x - r.width / 2, dy = e.clientY - r.y - r.height / 2;
      pointer = e.clientX; lastMove = Date.now();
      if (['idle', 'happy', 'listen'].includes(current.current)) gaze(Math.max(-.9, Math.min(.9, dx / 220)), Math.max(-.6, Math.min(.6, dy / 220)));
    };
    const leave = () => { pointer = null; gaze(0, 0); };
    addEventListener('pointermove', move); document.documentElement.addEventListener('pointerleave', leave);
    every('blink', 2000, 6500, () => { const el = stage.current!; el.classList.add('blink'); timers.open = window.setTimeout(() => el.classList.remove('blink'), 140); });
    every('glance', 3500, 7000, () => {
      if (current.current !== 'idle' || Date.now() - lastMove < 2500) return;
      const [x, y] = [[-.9, 0], [.9, 0], [0, -.6], [0, 0]][Math.random() * 4 | 0]; gaze(x, y);
      if (Math.random() < .35) { stage.current!.classList.add('snip'); timers.snip = window.setTimeout(() => stage.current?.classList.remove('snip'), 700); }
    });
    // Wandering: one CSS transition per walk, so there is no animation loop.
    if (roam) every('walk', 2500, 6500, () => {
      const el = stage.current!, pet = ref.current!;
      if (current.current !== 'idle' || isStill() || Date.now() - lastSent.current < IDLE_MS) return;
      const room = el.clientWidth - pet.offsetWidth;
      const target = pointer !== null && Math.random() < .3 ? pointer - el.getBoundingClientRect().x - pet.offsetWidth / 2 : Math.random() * room;
      const to = Math.max(0, Math.min(room, target));
      if (Math.abs(to - position()) > 30) walk(to, 70); // one steady pace, so the steps always match the ground
    });
    const size = () => { const pet = ref.current!; pet.style.transition = 'none'; pet.style.transform = 'translateX(0px)'; };
    addEventListener('resize', size);
    return () => { removeEventListener('pointermove', move); removeEventListener('resize', size); document.documentElement.removeEventListener('pointerleave', leave); Object.values(timers).forEach(clearTimeout); clearTimeout(arrive.current); };
  }, [roam]);
  function halt() { stage.current?.classList.remove('walking', 'hurry'); gaze(0, 0); }
  useEffect(() => {
    if (mood === 'idle') return;
    if (roam && ['listen', 'think', 'curious'].includes(mood)) { // a message was sent: hurry back
      lastSent.current = Date.now();
      if (!homing.current && position() > 1) walk(0, 260, true);
      return;
    }
    if (!homing.current && stage.current?.classList.contains('walking')) walk(position(), 1); // any other reaction stops him where he is
    if (mood !== 'happy') gaze(0, 0);
  }, [mood]);
  function click(e: React.MouseEvent) {
    const claw = (e.target as Element).closest('#cl, #cr');
    if (claw) { claw.classList.add('pinch'); setTimeout(() => claw.classList.remove('pinch'), 600); return; }
    clicks.current = [...clicks.current.filter(t => Date.now() - t < 2500), Date.now()];
    if (clicks.current.length >= 4) { clicks.current = []; setGrumpy(true); setTimeout(() => setGrumpy(false), 2000); return; }
    onClick();
  }
  const shown = grumpy ? 'angry' : mood;
  return (
    <div id="stage" ref={stage} className={`${shown} ${roam ? 'roam' : ''}`}>
      <button id="pet" ref={ref} onClick={click} onDoubleClick={onDouble} aria-label="Crabbo. Click to ask, double-click to dance">
        <span id="fx">{fx[shown]}</span>
        <svg id="crab" viewBox="0 0 40 30" shapeRendering="crispEdges" style={{ '--a': amp } as React.CSSProperties}>
          {Object.entries(parts).map(([name, px]) => {
            const cells = (list: typeof px) => list.map((p, i) => <rect key={i} {...p} width="1.05" height="1.05" />);
            // Same artwork; legs are only grouped by side so they can step in turn.
            return <g id={name} key={name} ref={name === 'eyes' || name === 'happyE' ? (name === 'eyes' ? eyes : undefined) : undefined}>
              {name === 'legs' ? <><g className="legL">{cells(px.filter(p => p.x < 20))}</g><g className="legR">{cells(px.filter(p => p.x >= 20))}</g></> : cells(px)}
            </g>;
          })}
          <path className="shutE" d="M13 17h4v1h-4zM23 17h4v1h-4z" fill="#140b07" />
          <path className="brow" d="M12.5 11.5l5 1.8M27.5 11.5l-5 1.8" stroke="#140b07" strokeWidth="1.2" />
        </svg>
      </button>
    </div>
  );
}
