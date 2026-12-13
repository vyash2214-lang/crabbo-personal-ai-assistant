import { createServer } from 'node:http';
import { mail } from './email/routes.ts';
import { chat } from './routes/chat.ts';
try { process.loadEnvFile(new URL('../../.env', import.meta.url)); } catch { /* no .env yet */ }
const port = Number(process.env.PORT || 3001);
createServer((req, res) => {
  if (req.url?.startsWith('/api/mail/')) return void mail(req, res);
  if (req.method === 'POST' && req.url === '/api/chat') return void chat(req, res);
  if (req.url === '/api/health') return void res.end(JSON.stringify({ configured: !!process.env.LLM_API_KEY }));
  res.writeHead(404).end();
}).listen(port, '127.0.0.1', () => console.log(`CRABBO API on http://localhost:${port}`));
