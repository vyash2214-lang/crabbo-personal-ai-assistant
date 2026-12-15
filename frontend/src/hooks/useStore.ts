import { useEffect, useState } from 'react';
export type Msg = { role: 'user' | 'assistant'; content: string; t: number; context?: string; sources?: { title: string; url: string }[] };
export type Draft = { id: number; to: string; cc: string; bcc: string; subject: string; body: string; threadId?: string; inReplyTo?: string };
export type Run = { id: number; goal: string; at: string; status: 'ready' | 'running' | 'awaiting approval' | 'completed' | 'failed' | 'cancelled'; report: string;
  steps: { tool: string; why: string; args: Record<string, string>; status: string; result?: string }[] };
export type Store = { name: string; purpose: string; mode: string; dials: number[]; chats: { id: number; title: string; msgs: Msg[] }[]; cur: number;
  todos: { text: string; done: boolean }[]; memories: string[]; memOn: boolean; saved: string[]; runs: Run[]; drafts: Draft[]; anim: boolean; amp: number; sound: boolean };
export const newChat = () => ({ id: Date.now(), title: 'New chat', msgs: [] as Msg[] });
const initial = (): Store => ({ name: '', purpose: 'Study', mode: 'Friendly', dials: Array(7).fill(3), chats: [newChat()], cur: 0, todos: [], memories: [], saved: [], runs: [], drafts: [], memOn: true, anim: true, amp: 1, sound: false });
export function useStore() {
  const storeKey = (window as any).crabboUser ? `crabbo-${(window as any).crabboUser}` : 'crabbo';
  const [s, set] = useState<Store>(() => {
    try { return { ...initial(), ...JSON.parse(localStorage.getItem(storeKey) || '{}') }; } catch { return initial(); }
  });
  useEffect(() => { try { localStorage.setItem(storeKey, JSON.stringify(s)); dispatchEvent(new Event('crabbo-change')); } catch { /* storage full or blocked */ } }, [s]);
  const update = (fn: (d: Store) => void) => set(prev => { const d = structuredClone(prev); fn(d); return d; });
  return [s, update] as const;
}
export type Update = ReturnType<typeof useStore>[1];
