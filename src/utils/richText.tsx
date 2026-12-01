import React from 'react';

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

interface ParsedNode {
  type: 'text' | 'element';
  text?: string;
  tag?: string;
  attrs?: Record<string, string>;
  children?: ParsedNode[];
}

function parseSafeHtmlTree(rawHtml: string): ParsedNode[] {
  const cleanHtml = (rawHtml || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|noscript)\b[^>]*\/?>/gi, '');

  const root: ParsedNode = { type: 'element', tag: 'root', children: [] };
  const stack: ParsedNode[] = [root];

  let i = 0;
  const len = cleanHtml.length;

  while (i < len) {
    const lt = cleanHtml.indexOf('<', i);
    const parent = stack[stack.length - 1];
    if (lt === -1) {
      const txt = cleanHtml.slice(i);
      if (txt) parent.children!.push({ type: 'text', text: decodeEntities(txt) });
      break;
    }
    if (lt > i) {
      const txt = cleanHtml.slice(i, lt);
      if (txt) parent.children!.push({ type: 'text', text: decodeEntities(txt) });
    }

    const gt = cleanHtml.indexOf('>', lt + 1);
    if (gt === -1) {
      parent.children!.push({ type: 'text', text: decodeEntities(cleanHtml.slice(lt)) });
      break;
    }

    const rawTag = cleanHtml.slice(lt + 1, gt).trim();
    i = gt + 1;
    if (!rawTag) continue;

    const isClosing = rawTag.startsWith('/');
    const tagBody = isClosing ? rawTag.slice(1).trim() : rawTag;
    const match = tagBody.match(/^([a-zA-Z0-9]+)/);
    if (!match) continue;
    const tag = match[1].toLowerCase();

    if (!ALLOWED_TAGS.has(tag)) continue;

    if (isClosing) {
      for (let s = stack.length - 1; s >= 1; s--) {
        if (stack[s].tag === tag) {
          stack.length = s;
          break;
        }
      }
      continue;
    }

    const attrs: Record<string, string> = {};
    const attrPart = tagBody.slice(match[0].length);
    const attrRe = /([a-zA-Z0-9_-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRe.exec(attrPart)) !== null) {
      const name = attrMatch[1].toLowerCase();
      const val = (attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '').trim();
      if (tag === 'a') {
        if (name === 'href' && isSafeRichUrl(val, true)) attrs.href = val;
        if (name === 'target' && val === '_blank') {
          attrs.target = '_blank';
          attrs.rel = 'noopener noreferrer';
        }
      } else if (tag === 'img') {
        if (name === 'src' && isSafeRichUrl(val, false)) attrs.src = val;
        if (name === 'alt') attrs.alt = val.slice(0, 160);
      } else if (tag === 'th' || tag === 'td') {
        if ((name === 'colspan' || name === 'rowspan') && /^\d{1,2}$/.test(val)) {
          attrs[name] = val;
        }
      }
    }

    const node: ParsedNode = { type: 'element', tag, attrs, children: [] };
    parent.children!.push(node);

    const selfClosing = VOID_TAGS.has(tag) || rawTag.endsWith('/');
    if (!selfClosing) {
      stack.push(node);
    }
  }

  return root.children || [];
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function renderNode(node: ParsedNode, key: string): React.ReactNode {
  if (node.type === 'text') {
    return node.text;
  }

  const tag = node.tag || 'p';
  const children = (node.children || []).map((c, idx) => renderNode(c, `${key}-${idx}`));
  const attrs = node.attrs || {};

  switch (tag) {
    case 'h1':
      return (
        <h1 key={key} className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A] mt-6 mb-3">
          {children}
        </h1>
      );
    case 'h2':
      return (
        <h2 key={key} className="font-display text-xl sm:text-2xl font-semibold text-[#0B1F4A] mt-6 mb-2.5">
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} className="font-display text-lg font-semibold text-[#0B1F4A] mt-5 mb-2">
          {children}
        </h3>
      );
    case 'h4':
      return (
        <h4 key={key} className="font-display text-base font-semibold text-[#0B1F4A] mt-4 mb-1.5">
          {children}
        </h4>
      );
    case 'p':
      return (
        <p key={key} className="text-sm sm:text-base text-slate-700 leading-relaxed mb-3">
          {children}
        </p>
      );
    case 'br':
      return <br key={key} />;
    case 'hr':
      return <hr key={key} className="my-5 border-[#C9A227]/30" />;
    case 'strong':
    case 'b':
      return (
        <strong key={key} className="font-semibold text-[#0B1F4A]">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline">
          {children}
        </u>
      );
    case 'ul':
      return (
        <ul key={key} className="list-disc pl-6 space-y-1.5 mb-4 text-sm sm:text-base text-slate-700">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="list-decimal pl-6 space-y-1.5 mb-4 text-sm sm:text-base text-slate-700">
          {children}
        </ol>
      );
    case 'li':
      return <li key={key}>{children}</li>;
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="border-l-4 border-[#C9A227] pl-4 py-1 my-4 italic text-slate-600 bg-[#F4F7FB] rounded-r-xl"
        >
          {children}
        </blockquote>
      );
    case 'table':
      return (
        <div key={key} className="overflow-x-auto my-5 rounded-xl border border-[#0B1F4A]/15">
          <table className="w-full text-sm text-left border-collapse">{children}</table>
        </div>
      );
    case 'thead':
      return (
        <thead key={key} className="bg-[#0B1F4A] text-white text-xs uppercase tracking-wider">
          {children}
        </thead>
      );
    case 'tbody':
      return (
        <tbody key={key} className="divide-y divide-slate-200 bg-white">
          {children}
        </tbody>
      );
    case 'tr':
      return <tr key={key}>{children}</tr>;
    case 'th':
      return (
        <th
          key={key}
          colSpan={attrs.colspan ? Number(attrs.colspan) : undefined}
          rowSpan={attrs.rowspan ? Number(attrs.rowspan) : undefined}
          className="px-4 py-2.5 font-semibold"
        >
          {children}
        </th>
      );
    case 'td':
      return (
        <td
          key={key}
          colSpan={attrs.colspan ? Number(attrs.colspan) : undefined}
          rowSpan={attrs.rowspan ? Number(attrs.rowspan) : undefined}
          className="px-4 py-2.5 text-slate-700"
        >
          {children}
        </td>
      );
    case 'a':
      return (
        <a
          key={key}
          href={attrs.href || '#'}
          target={attrs.target}
          rel={attrs.target === '_blank' ? 'noopener noreferrer' : undefined}
          className="text-[#0B1F4A] font-semibold underline decoration-[#C9A227] hover:text-[#9A7A16]"
        >
          {children}
        </a>
      );
    case 'img':
      if (!attrs.src) return null;
      return (
        <img
          key={key}
          src={attrs.src}
          alt={attrs.alt || ''}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="my-4 max-w-full rounded-xl border border-slate-200"
        />
      );
    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export function SafeRichText({ html }: { html: string }) {
  const nodes = parseSafeHtmlTree(html);
  return <div className="rich-content">{nodes.map((n, idx) => renderNode(n, `node-${idx}`))}</div>;
}
