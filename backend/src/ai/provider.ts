// Works with any OpenAI-compatible /chat/completions API. Swap this file to change providers.
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string | object[] };
export async function* stream(messages: Msg[], signal: AbortSignal) {
  const { LLM_API_KEY: key, LLM_BASE_URL: base = 'https://api.openai.com/v1', LLM_MODEL: model = 'gpt-4o-mini' } = process.env;
  if (!key) throw new Error('No API key. Add LLM_API_KEY to .env and restart.');
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages, stream: true }),
  });
  if (!r.ok || !r.body) throw new Error(`AI provider error ${r.status}. Check your key, model and quota.`);
  let buf = '';
  for await (const chunk of r.body.pipeThrough(new TextDecoderStream()) as any) {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
      const choice = JSON.parse(line.slice(5)).choices?.[0];
      if (choice?.delta?.content) yield choice.delta.content as string;
      if (choice?.finish_reason === 'length') yield '\n\n(Reply hit the model’s length limit. Ask me to continue.)';
    }
  }
}
