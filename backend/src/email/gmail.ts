// Gmail provider adapter. Tokens stay on the server, encrypted at rest.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const dir = new URL('../../data/', import.meta.url), file = new URL('gmail.enc', dir);
const env = (k: string, d = '') => process.env[k] || d;
export const configured = () => !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET') && env('MAIL_SECRET').length >= 16);
export const audit = (line: string) => { mkdirSync(dir, { recursive: true }); appendFileSync(new URL('audit.log', dir), `${new Date().toISOString()} ${line}\n`); };
const key = () => scryptSync(env('MAIL_SECRET'), 'crabbo-mail', 32);
type Tok = { access: string; refresh: string; expires: number };
function save(t: Tok) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), data = Buffer.concat([c.update(JSON.stringify(t)), c.final()]);
  mkdirSync(dir, { recursive: true }); writeFileSync(file, Buffer.concat([iv, c.getAuthTag(), data]), { mode: 0o600 });
}
export function load(): Tok | null {
  try { const b = readFileSync(file), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString()); } catch { return null; }
}
const states = new Set<string>();
const redirect = () => env('GOOGLE_REDIRECT_URI', 'http://localhost:5173/api/mail/callback');
export function authUrl() {
  const state = randomBytes(16).toString('hex'); states.add(state);
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), redirect_uri: redirect(), response_type: 'code', scope: 'https://www.googleapis.com/auth/gmail.modify', access_type: 'offline', prompt: 'consent', state });
}
async function token(params: Record<string, string>) {
  const r = await fetch(env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token'), { method: 'POST', body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...params }) });
  if (!r.ok) throw new Error('Google sign-in failed or expired. Disconnect and connect again.');
  return await r.json() as { access_token: string; refresh_token?: string; expires_in: number };
}
export async function finishAuth(code: string, state: string) {
  if (!states.delete(state)) throw new Error('Invalid sign-in state. Start again.');
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: redirect() });
  save({ access: t.access_token, refresh: t.refresh_token!, expires: Date.now() + t.expires_in * 1000 }); audit('connected gmail');
}
export function disconnect() { const t = load(); if (t) fetch(`https://oauth2.googleapis.com/revoke?token=${t.refresh}`, { method: 'POST' }).catch(() => {}); rmSync(file, { force: true }); audit('disconnected gmail'); }
async function api(path: string, body?: unknown): Promise<any> {
  const t = load(); if (!t) throw new Error('Gmail isn’t connected.');
  if (Date.now() > t.expires - 60_000) { const n = await token({ grant_type: 'refresh_token', refresh_token: t.refresh }); t.access = n.access_token; t.expires = Date.now() + n.expires_in * 1000; save(t); }
  const r = await fetch(env('GMAIL_API_BASE', 'https://gmail.googleapis.com/gmail/v1/users/me') + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${t.access}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`Gmail error ${r.status}.`);
  return r.json();
}
const header = (m: any, n: string): string => m.payload?.headers?.find((h: any) => h.name.toLowerCase() === n)?.value ?? '';
const summary = (m: any) => ({ id: m.id, threadId: m.threadId, from: header(m, 'from'), replyTo: header(m, 'reply-to'), to: header(m, 'to'), cc: header(m, 'cc'), subject: header(m, 'subject'), date: header(m, 'date'), messageId: header(m, 'message-id'), snippet: m.snippet ?? '', labels: (m.labelIds ?? []) as string[] });
function parts(p: any): any[] { return p ? [p, ...(p.parts ?? []).flatMap(parts)] : []; }
const decode = (d = '') => Buffer.from(d, 'base64url').toString('utf8');
export async function list(q: string, label: string, page?: string) {
  const qs = new URLSearchParams({ maxResults: '15' }); if (q) qs.set('q', q); if (label) qs.set('labelIds', label); if (page) qs.set('pageToken', page);
  if (label === 'SPAM' || label === 'TRASH') qs.set('includeSpamTrash', 'true');
  const r = await api(`/messages?${qs}`);
  const messages = await Promise.all((r.messages ?? []).map(async (m: any) => summary(await api(`/messages/${m.id}?format=metadata`))));
  return { messages, next: r.nextPageToken as string | undefined };
}
export async function get(id: string) {
  const m = await api(`/messages/${encodeURIComponent(id)}?format=full`), all = parts(m.payload);
  const plain = all.find(p => p.mimeType === 'text/plain' && p.body?.data), html = all.find(p => p.mimeType === 'text/html' && p.body?.data);
  // Email HTML is never rendered; tags are stripped to plain text.
  const text = plain ? decode(plain.body.data) : decode(html?.body.data).replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return { ...summary(m), body: text.trim() || m.snippet, attachments: all.filter(p => p.filename && p.body?.attachmentId).map(p => ({ name: p.filename, id: p.body.attachmentId, size: p.body.size })) };
}
export const attachment = async (id: string, att: string) => (await api(`/messages/${encodeURIComponent(id)}/attachments/${encodeURIComponent(att)}`)).data as string;
export const modify = (id: string, add: string[], remove: string[]) => api(`/messages/${encodeURIComponent(id)}/modify`, { addLabelIds: add, removeLabelIds: remove });
export async function trash(id: string) { await api(`/messages/${encodeURIComponent(id)}/trash`, {}); audit(`trashed ${id}`); }
const line = (s: unknown) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
export async function send(d: any) {
  if (!line(d.to)) throw new Error('Add a recipient.');
  const head = [`To: ${line(d.to)}`, d.cc && `Cc: ${line(d.cc)}`, d.bcc && `Bcc: ${line(d.bcc)}`, `Subject: =?UTF-8?B?${Buffer.from(line(d.subject)).toString('base64')}?=`,
    d.inReplyTo && `In-Reply-To: ${line(d.inReplyTo)}`, d.inReplyTo && `References: ${line(d.inReplyTo)}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64'].filter(Boolean);
  const raw = Buffer.from(`${head.join('\r\n')}\r\n\r\n${Buffer.from(String(d.body ?? '')).toString('base64').replace(/.{76}/g, '$&\r\n')}`).toString('base64url');
  const r = await api('/messages/send', { raw, threadId: d.threadId });
  audit(`sent ${r.id}`); return { id: r.id };
}
