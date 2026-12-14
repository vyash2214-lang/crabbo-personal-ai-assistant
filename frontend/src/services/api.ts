export async function ask(body: unknown, signal: AbortSignal, onText: (t: string) => void, onSources?: (s: { title: string; url: string }[]) => void) {
  const send = () => fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-password': encodeURIComponent(localStorage.getItem('crabbo-pass') || '') }, body: JSON.stringify(body), signal });
  let r = await send();
  if (r.status === 401) {
    const password = prompt('Enter the CRABBO password');
    if (password) { localStorage.setItem('crabbo-pass', password); r = await send(); }
  }
  if (r.status === 413) throw new Error('That attachment is too large for the online version. Try a smaller one.');
  if (!r.ok || !r.body) throw new Error((await r.text()) || 'Can’t reach the CRABBO server. Is it running?');
  onSources?.(JSON.parse(decodeURIComponent(r.headers.get('x-sources') || '%5B%5D')));
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let all = '';
  for (;;) { const { done, value } = await reader.read(); if (done) return all; all += value; onText(all); }
}
