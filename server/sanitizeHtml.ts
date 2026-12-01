// Zero-dependency allowlist HTML sanitizer for CMS Rich Text pages (server-side)
// Strips all scripts, event handlers, inline styles, unsafe tags, and unsafe URL schemes.

const ALLOWED_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'blockquote',
  'hr',
  'a',
  'img',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const STRIP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'form',
  'input',
  'textarea',
  'button',
  'select',
  'noscript',
]);

export function isSafeRichUrl(raw: string, allowHash = true): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (allowHash && val.startsWith('#')) return true;
  if (val.startsWith('/api/uploads/') || val === '/logo.png' || val.startsWith('/')) {
    return !val.startsWith('//');
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val: string): string {
  return val.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function sanitizeRichHtml(input: string): string {
  if (typeof input !== 'string' || !input.trim()) return '';

  // Remove HTML comments
  let html = input.replace(/<!--[\s\S]*?-->/g, '');

  // Strip dangerous tag blocks completely (e.g. <script>...</script>)
  for (const tag of STRIP_CONTENT_TAGS) {
    const blockRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    html = html.replace(blockRe, '');
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    html = html.replace(selfRe, '');
  }

  let out = '';
  let i = 0;
  const len = html.length;

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      out += escapeText(html.slice(i));
      break;
    }
    if (lt > i) {
      out += escapeText(html.slice(i, lt));
    }
    const gt = html.indexOf('>', lt + 1);
    if (gt === -1) {
      out += escapeText(html.slice(lt));
      break;
    }

    const rawTag = html.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (!rawTag) continue;
    const isClosing = rawTag.startsWith('/');
    const tagBody = isClosing ? rawTag.slice(1).trim() : rawTag;
    const tagNameMatch = tagBody.match(/^([a-zA-Z0-9]+)/);
    if (!tagNameMatch) continue;
    const tagName = tagNameMatch[1].toLowerCase();

    if (!ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (isClosing) {
      if (!VOID_TAGS.has(tagName)) {
        out += `</${tagName}>`;
      }
      continue;
    }

    const attrPart = tagBody.slice(tagNameMatch[0].length);
    const attrs: string[] = [];

    if (tagName === 'a' || tagName === 'img' || tagName === 'th' || tagName === 'td') {
      const attrRe = /([a-zA-Z0-9_-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let match: RegExpExecArray | null;
      let hasExternalBlank = false;
      while ((match = attrRe.exec(attrPart)) !== null) {
        const attrName = match[1].toLowerCase();
        const attrVal = (match[2] ?? match[3] ?? match[4] ?? '').trim();

        if (tagName === 'a') {
          if (attrName === 'href' && isSafeRichUrl(attrVal, true)) {
            attrs.push(`href="${escapeAttr(attrVal)}"`);
          } else if (attrName === 'target' && attrVal === '_blank') {
            hasExternalBlank = true;
          }
        } else if (tagName === 'img') {
          if (attrName === 'src' && isSafeRichUrl(attrVal, false)) {
            attrs.push(`src="${escapeAttr(attrVal)}"`);
          } else if (attrName === 'alt') {
            attrs.push(`alt="${escapeAttr(attrVal.slice(0, 160))}"`);
          }
        } else if (tagName === 'th' || tagName === 'td') {
          if ((attrName === 'colspan' || attrName === 'rowspan') && /^\d{1,2}$/.test(attrVal)) {
            attrs.push(`${attrName}="${attrVal}"`);
          }
        }
      }
      if (tagName === 'a' && hasExternalBlank) {
        attrs.push('target="_blank"');
        attrs.push('rel="noopener noreferrer"');
      }
    }

    const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
    if (VOID_TAGS.has(tagName)) {
      out += `<${tagName}${attrStr} />`;
    } else {
      out += `<${tagName}${attrStr}>`;
    }
  }

  return out;
}
