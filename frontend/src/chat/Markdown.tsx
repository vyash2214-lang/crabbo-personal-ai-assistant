// Headings, lists, code blocks, bold and inline code as React elements (no raw HTML).
const inline = (t: string) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((s, i) => s.startsWith('**') && s.length > 4 ? <b key={i}>{s.slice(2, -2)}</b> : s.startsWith('`') && s.length > 2 ? <code key={i}>{s.slice(1, -1)}</code> : s);
function blocks(text: string, key: number) {
  const out: React.ReactNode[] = [], lines = text.split('\n'), item = /^\s*([-*•]|\d+[.)])\s+/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (/^#{1,6}\s/.test(line)) out.push(<h3 key={i}>{inline(line.replace(/^#+\s/, ''))}</h3>);
    else if (item.test(line)) {
      const ordered = /^\s*\d/.test(line), items: string[] = [], start = parseInt(line.trim()) || 1, from = i;
      for (; i < lines.length && item.test(lines[i]) && /^\s*\d/.test(lines[i]) === ordered; i++) items.push(lines[i].replace(item, ''));
      i--;
      const li = items.map((t, n) => <li key={n}>{inline(t)}</li>);
      out.push(ordered ? <ol key={from} start={start}>{li}</ol> : <ul key={from}>{li}</ul>);
    } else out.push(<p key={i}>{inline(line)}</p>);
  }
  return <div key={key}>{out}</div>;
}
export function Markdown({ text }: { text: string }) {
  return <>{text.split('```').map((b, i) => i % 2 ? <pre key={i}>{b.replace(/^\w*\n/, '')}</pre> : blocks(b, i))}</>;
}
