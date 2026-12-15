// Cloud sync: one document per account, with a version number so devices can't silently overwrite each other.
import { supabase } from './supabase';
const canon = (v: any): string => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x);
let id = '', version = 0, synced = '', timer = 0, busy = false, stopped = false;
const cache = () => `crabbo-${id}`, meta = () => `crabbo-sync-${id}`;
const local = () => JSON.parse(localStorage.getItem(cache()) || 'null');
const mark = (dirty: boolean) => localStorage.setItem(meta(), JSON.stringify({ version, dirty }));
const status = (text: string) => dispatchEvent(new CustomEvent('crabbo-sync', { detail: text }));
const remote = () => supabase!.from('user_data').select('data, version').eq('user_id', id).maybeSingle();
function backup() { localStorage.setItem(`crabbo-backup-${id}`, localStorage.getItem(cache()) || ''); }
export async function load(userId: string) {
  id = userId; synced = ''; stopped = false; version = 0;
  const m = JSON.parse(localStorage.getItem(meta()) || '{}');
  const { data: row, error } = await remote();
  if (error) {
    if (!local()) throw new Error('Couldn’t load your data. Check your connection and reload.');
    version = m.version || 0; return;
  }
  if (!row) {
    const old = localStorage.getItem('crabbo');
    if (!local() && old && confirm('Import the CRABBO data saved in this browser into this account? Only do this if it’s yours.')) localStorage.setItem(cache(), old);
    return;
  }
  version = row.version;
  if (m.dirty && m.version === row.version) return; // unsynced edits from last time: keep and upload them
  if (m.dirty && local()) { backup(); alert('This account changed on another device. The cloud copy was loaded; your unsent changes are kept in this browser as a backup.'); }
  synced = canon(row.data); localStorage.setItem(cache(), JSON.stringify(row.data)); mark(false);
}
export async function push(): Promise<boolean> {
  clearTimeout(timer);
  const data = local();
  if (!data || stopped) return !stopped;
  if (busy) { timer = window.setTimeout(push, 1000); return false; }
  const text = canon(data);
  if (text === synced) { mark(false); status('Saved'); return true; }
  busy = true; mark(true); status('Saving...');
  const next = version + 1;
  const q = version ? supabase!.from('user_data').update({ data, version: next, updated_at: new Date().toISOString() }).eq('user_id', id).eq('version', version) : supabase!.from('user_data').insert({ user_id: id, data, version: next });
  const { data: rows, error } = await q.select('version');
  busy = false;
  if (error && error.code !== '23505') { status('Not saved yet, retrying'); timer = window.setTimeout(push, 10_000); return false; }
  if (!rows?.length) { stopped = true; backup(); status('Changed on another device. Reload this page.'); return false; }
  version = next; synced = text; mark(false); status('Saved');
  return canon(local()) === synced ? true : push();
}
export function start() {
  const change = () => { if (canon(local()) === synced) return; mark(true); clearTimeout(timer); timer = window.setTimeout(push, 1500); };
  const focus = async () => { if (canon(local()) !== synced) return void push(); const { data } = await remote(); if (data && data.version > version) location.reload(); };
  addEventListener('crabbo-change', change); addEventListener('online', push); addEventListener('focus', focus);
  change();
  return () => { removeEventListener('crabbo-change', change); removeEventListener('online', push); removeEventListener('focus', focus); clearTimeout(timer); };
}
export async function signOut() {
  const saved = await push();
  if (!saved && !confirm('Some changes aren’t saved to the cloud yet. Sign out anyway? They stay in this browser.')) return;
  if (saved) { localStorage.removeItem(cache()); localStorage.removeItem(meta()); }
  await supabase!.auth.signOut();
}
