import { useEffect, useRef, useState } from 'react';
import { parts } from './sprite';
import type { Mood } from './useMascot';
const fx: Partial<Record<Mood,string>> = { think: '...', confused: '?', sleep: 'Z z', celebrate: '✦ ✧ ✦', laugh: 'ha!' };
export function Crab({ mood, amp, onClick, onDouble }: { mood: Mood; amp: number; onClick: () => void; onDouble: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [look, setLook] = useState('');
  useEffect(() => {
    const move = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); setLook(`translate(${Math.sign(e.clientX - r.x - 66) * .5}px, ${Math.sign(e.clientY - r.y - 55) * .4}px)`); };
    addEventListener('pointermove', move); return () => removeEventListener('pointermove', move);
  }, []);
  return (
    <div id="stage" className={mood}>
      <button id="pet" ref={ref} onClick={onClick} onDoubleClick={onDouble} aria-label="Crabbo. Click to ask, double-click to dance">
        <span id="fx">{fx[mood]}</span>
        <svg id="crab" viewBox="0 0 40 30" shapeRendering="crispEdges" style={{ '--a': amp } as React.CSSProperties}>
          {Object.entries(parts).map(([name, px]) => (
            <g id={name} key={name} style={name === 'eyes' && mood === 'idle' ? { transform: look } : undefined}>
              {px.map((p, i) => <rect key={i} {...p} width="1.05" height="1.05" />)}
            </g>
          ))}
          <path className="shutE" d="M13 17h4v1h-4zM23 17h4v1h-4z" fill="#140b07" />
          <path className="brow" d="M12.5 11.5l5 1.8M27.5 11.5l-5 1.8" stroke="#140b07" strokeWidth="1.2" />
        </svg>
      </button>
    </div>
  );
}
