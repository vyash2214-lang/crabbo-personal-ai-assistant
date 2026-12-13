// Renders code blocks, bold and inline code as React elements (no raw HTML).
export function Markdown({ text }: { text: string }) {
  return <>{text.split('```').map((block, i) => i % 2 ? <pre key={i}>{block.replace(/^\w*\n/, '')}</pre> :
    block.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((s, j) => s.startsWith('**') && s.length > 4 ? <b key={i+'-'+j}>{s.slice(2,-2)}</b> : s.startsWith('`') && s.length > 2 ? <code key={i+'-'+j}>{s.slice(1,-1)}</code> : s))}</>;
}
