const PATH = /^\/(?!\/)[\w\-./#?=&+%]*$/;
const OWN_SITE = /^https:\/\/(?:www\.)?nastown\.com(?=\/)/;
const WHATSAPP = /^https:\/\/wa\.me\/919560111954(?:\?[\w%.=&+-]*)?$/;

export function safeHref(raw) {
  const url = String(raw).trim().replace(OWN_SITE, '');
  if (PATH.test(url)) return { href: url, internal: true };
  if (WHATSAPP.test(url)) return { href: url, internal: false };
  return null;
}

export function inlineParts(text) {
  const parts = [];
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > at) parts.push({ type: 'text', text: text.slice(at, m.index) });
    if (m[1] != null) parts.push({ type: 'bold', text: m[1] });
    else {
      const link = safeHref(m[3]);
      parts.push(link ? { type: 'link', text: m[2].replace(/\*\*/g, ''), ...link } : { type: 'text', text: m[2] });
    }
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ type: 'text', text: text.slice(at) });
  return parts;
}

export function chatBlocks(text) {
  const blocks = [];
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (!line) { blocks.push(null); continue; }
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === 'list') last.items.push(bullet[1]);
      else blocks.push({ type: 'list', items: [bullet[1]] });
    } else {
      blocks.push({ type: 'text', text: line.replace(/^#+\s*/, '') });
    }
  }
  return blocks.filter(Boolean);
}
