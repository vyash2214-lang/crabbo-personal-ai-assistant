import type { IncomingMessage, ServerResponse } from 'node:http';
import * as gmail from './gmail.ts';
// Mail is only available from this computer, even when the app is shared on the LAN.
function local(req: IncomingMessage) {
  const ips = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',');
  const host = /^(localhost|127\.0\.0\.1)(:\d+)?$/, origin = req.headers.origin;
  return ips.every(ip => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip.trim())) && host.test(req.headers.host ?? '') && (!origin || host.test(origin.replace(/^https?:\/\//, '')));
}
let sends: number[] = [];
export async function mail(req: IncomingMessage, res: ServerResponse) {
  const out = (code: number, data: unknown) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(data));
  try {
    if (!local(req)) return void out(403, { error: 'Mail only works on the computer running CRABBO.' });
    const url = new URL(req.url!, 'http://localhost');
    if (url.pathname === '/api/mail/status') return void out(200, { configured: gmail.configured(), connected: !!gmail.load() });
    if (url.pathname === '/api/mail/auth' && gmail.configured()) return void res.writeHead(302, { location: gmail.authUrl() }).end();
    if (url.pathname === '/api/mail/callback') { await gmail.finishAuth(url.searchParams.get('code') ?? '', url.searchParams.get('state') ?? ''); return void res.writeHead(302, { location: '/?mail=connected' }).end(); }
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return void out(404, { error: 'Not found' });
    let body = ''; for await (const c of req) { body += c; if (body.length > 200_000) throw new Error('Request too large.'); }
    const d = JSON.parse(body);
    if (d.action === 'list') return void out(200, await gmail.list(String(d.q ?? ''), String(d.label ?? ''), d.page));
    if (d.action === 'get') return void out(200, await gmail.get(d.id));
    if (d.action === 'attachment') return void out(200, { data: await gmail.attachment(d.id, d.att) });
    if (d.action === 'modify') return void out(200, await gmail.modify(d.id, d.add ?? [], d.remove ?? []));
    if (d.action === 'trash') { await gmail.trash(d.id); return void out(200, {}); }
    if (d.action === 'disconnect') { gmail.disconnect(); return void out(200, {}); }
    if (d.action === 'send') {
      // Set only by the review screen's Send button. The AI has no route to this.
      if (d.confirmed !== true) throw new Error('Sending needs your confirmation.');
      sends = sends.filter(t => t > Date.now() - 60_000); if (sends.length >= 10) throw new Error('Send limit reached. Wait a minute.'); sends.push(Date.now());
      return void out(200, await gmail.send(d.draft));
    }
    out(400, { error: 'Unknown action' });
  } catch (e) { out(500, { error: e instanceof Error ? e.message : 'Mail error' }); }
}
