export async function search(query: string, signal: AbortSignal): Promise<{ title: string; url: string; content: string }[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error('Web search isn’t set up. Add TAVILY_API_KEY to .env, or untick "Search the web".');
  const r = await fetch(process.env.SEARCH_URL || 'https://api.tavily.com/search', {
    method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, max_results: 5 }),
  });
  if (!r.ok) throw new Error(`Search failed (${r.status}).`);
  return ((await r.json()) as any).results.filter((x: any) => /^https?:\/\//.test(x.url));
}
