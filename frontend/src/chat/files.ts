export type Attachment = { name: string; image?: string; text?: string };
export const accept = '.png,.jpg,.jpeg,.webp,.gif,.pdf,.docx,.txt';
export async function readFile(f: File): Promise<Attachment> {
  const ext = f.name.split('.').pop()!.toLowerCase();
  if (!accept.split(',').includes('.' + ext)) throw new Error(`${f.name}: unsupported file type.`);
  if (f.size > 5_000_000) throw new Error(`${f.name}: files must be under 5 MB.`);
  if (['png','jpg','jpeg','webp','gif'].includes(ext)) return { name: f.name, image: await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(f); }) };
  let text = '';
  if (ext === 'txt') text = await f.text();
  else if (ext === 'docx') text = (await (await import('mammoth')).default.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
  else {
    const pdf = await import('pdfjs-dist');
    pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    const doc = await pdf.getDocument({ data: await f.arrayBuffer() }).promise;
    for (let i = 1; i <= doc.numPages && text.length < 40_000; i++) text += (await (await doc.getPage(i)).getTextContent()).items.map(x => ('str' in x ? x.str : '')).join(' ') + '\n';
  }
  if (!text.trim()) throw new Error(`${f.name}: no readable text found.`);
  return { name: f.name, text: text.length > 40_000 ? text.slice(0, 40_000) + '\n[Truncated]' : text };
}
