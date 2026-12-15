import { useCallback, useEffect, useRef, useState } from 'react';
export const states = ['idle','greet','think','happy','laugh','confused','sad','angry','sleep','wake','celebrate','dance','listen','talk','curious','surprised'] as const;
export type Mood = typeof states[number];
export function useMascot(sound: boolean) {
  const [mood, setMood] = useState<Mood>('greet');
  const now = useRef<Mood>('greet');
  const timer = useRef(0);
  const audio = useRef<AudioContext>(undefined);
  const act = useCallback((next: Mood, ms = 2200, force = false) => {
    if ((now.current === 'think' || now.current === 'curious') && !force && next !== now.current) return;
    clearTimeout(timer.current);
    now.current = next; setMood(next);
    if (!['idle','think','sleep','listen','talk','curious'].includes(next)) timer.current = window.setTimeout(() => act('idle'), ms);
    if (sound && (next === 'celebrate' || next === 'wake')) {
      const a = (audio.current ??= new AudioContext()), o = a.createOscillator(), g = a.createGain();
      o.type = 'square'; o.frequency.value = next === 'wake' ? 330 : 660; g.gain.value = 0.03;
      o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.12);
    }
  }, [sound]);
  useEffect(() => {
    let sleep = 0;
    const awake = () => {
      if (now.current === 'sleep') act('wake', 1200);
      clearTimeout(sleep);
      sleep = window.setTimeout(() => { if (now.current === 'idle') act('sleep'); }, 180_000);
    };
    awake(); addEventListener('pointerdown', awake); addEventListener('keydown', awake);
    act(now.current);
    return () => { clearTimeout(sleep); clearTimeout(timer.current); removeEventListener('pointerdown', awake); removeEventListener('keydown', awake); };
  }, [act]);
  return { mood, act };
}
