/**
 * Client-side HTML sanitizer preventing XSS inside the rich document editor
 * and document preview panes.
 */
export function sanitizeHtml(input: string): string {
  if (!input) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'text/html');

  const allowedTags = new Set([
    'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
    'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
    'BLOCKQUOTE', 'HR', 'DIV', 'SPAN',
  ]);

  const allowedAttrs = new Set(['style', 'colspan', 'rowspan', 'align']);

  const walk = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!allowedTags.has(el.tagName)) {
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(el.tagName)) {
            el.remove();
            continue;
          }
          // Unwrap unknown tags preserving text content
          const frag = doc.createDocumentFragment();
          while (el.firstChild) {
            frag.appendChild(el.firstChild);
          }
          el.replaceWith(frag);
          walk(node);
          return;
        }
        // Filter attributes strictly
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || !allowedAttrs.has(name)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'style') {
            const safeStyle = attr.value
              .split(';')
              .map((rule) => rule.trim())
              .filter((rule) => /^(text-align|font-weight|font-style|text-decoration)\s*:\s*[a-zA-Z0-9\s\-]+$/i.test(rule))
              .join('; ');
            if (safeStyle) {
              el.setAttribute('style', safeStyle);
            } else {
              el.removeAttribute('style');
            }
          }
        }
        walk(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+\n/g, '\n').trim();
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
