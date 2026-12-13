export async function ask(body: unknown, signal: AbortSignal, onText: (t: string) => void, onSources?: (s: { title: string; url: string }[]) => void) {
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!r.ok || !r.body) throw new Error((await r.text()) || 'Can’t reach the CRABBO server. Is it running?');
  onSources?.(JSON.parse(decodeURIComponent(r.headers.get('x-sources') || '%5B%5D')));
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let all = '';
  for (;;) { const { done, value } = await reader.read(); if (done) return all; all += value; onText(all); }
}
