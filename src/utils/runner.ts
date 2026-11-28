import { WorkspaceNode } from '../types/editor';
import { findNodeByPath } from './workspaceTree';

export type RunKind = 'html' | 'javascript' | 'json' | 'markdown';

export interface RunPayload {
  kind: RunKind;
  /** Full HTML document to render inside the sandboxed iframe. */
  srcDoc: string;
  /** Short label shown in the header, e.g. "index.html". */
  title: string;
}

export const RUNNABLE_LANGUAGE_IDS = ['html', 'javascript', 'json', 'markdown'];

export function isRunnableLanguage(languageId: string): boolean {
  return RUNNABLE_LANGUAGE_IDS.includes(languageId);
}

export function describeUnsupported(languageId: string): string {
  return `Run មិនទាន់គាំទ្រ "${languageId}" ទេ។ គាំទ្រ: HTML, JavaScript, JSON, Markdown។`;
}

const BRIDGE_TOKEN = 'yosuke-run';

/** Injected first so console output and errors are sent to the Console tab. */
const CONSOLE_BRIDGE = `<script>
(function () {
  var TOKEN = '${BRIDGE_TOKEN}';
  function fmt(v) {
    if (typeof v === 'string') return v;
    if (v instanceof Error) return v.stack || v.message;
    try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
  }
  function send(level, args) {
    try {
      parent.postMessage({ token: TOKEN, level: level, text: Array.prototype.map.call(args, fmt).join(' ') }, '*');
    } catch (e) {}
  }
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (lvl) {
    var orig = console[lvl];
    console[lvl] = function () { send(lvl, arguments); if (orig) orig.apply(console, arguments); };
  });
  window.addEventListener('error', function (e) {
    send('error', [e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')]);
  });
  window.addEventListener('unhandledrejection', function (e) {
    send('error', ['Unhandled promise rejection: ' + fmt(e.reason)]);
  });
})();
<\/script>`;

export function isBridgeMessage(data: unknown): data is { token: string; level: string; text: string } {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { token?: string }).token === BRIDGE_TOKEN &&
    typeof (data as { text?: unknown }).text === 'string'
  );
}

function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i);
}

function resolveRelative(baseDir: string, href: string): string | null {
  if (!href || /^(https?:|data:|blob:|\/\/|#)/i.test(href)) return null;
  const clean = href.split('#')[0].split('?')[0];
  const parts = (clean.startsWith('/') ? clean.slice(1) : baseDir ? `${baseDir}/${clean}` : clean).split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function escapeForScript(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script');
}

/** Inline workspace CSS/JS referenced by the HTML so it works without a server. */
function inlineWorkspaceAssets(html: string, entryPath: string, nodes: WorkspaceNode[]): string {
  const baseDir = dirname(entryPath);
  const readFile = (href: string): string | null => {
    const resolved = resolveRelative(baseDir, href);
    if (resolved === null) return null;
    const node = findNodeByPath(nodes, resolved);
    return node && node.type === 'file' ? node.content ?? '' : null;
  };

  let out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const m = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (!m) return tag;
    const css = readFile(m[1]);
    return css === null ? tag : `<style>\n${css}\n</style>`;
  });

  out = out.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, pre, src, post) => {
    const js = readFile(src);
    if (js === null) return tag;
    const attrs = `${pre} ${post}`.replace(/\s+/g, ' ').trim();
    return `<script${attrs ? ' ' + attrs : ''}>\n${escapeForScript(js)}\n</script>`;
  });

  return out;
}

function withBridge(html: string): string {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}\n${CONSOLE_BRIDGE}`);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${CONSOLE_BRIDGE}</head>`);
  return `${CONSOLE_BRIDGE}\n${html}`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Tiny Markdown renderer: headings, bold/italic, code, links, lists, paragraphs. */
function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inCode = false;
  let inList = false;
  const inline = (t: string) =>
    escapeHtml(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      html.push(inCode ? '</pre>' : '<pre>');
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      html.push(escapeHtml(line));
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      closeList();
      html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      continue;
    }
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    if (li) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${inline(li[1])}</li>`);
      continue;
    }
    closeList();
    if (line.trim()) html.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  if (inCode) html.push('</pre>');
  return html.join('\n');
}

const BASE_STYLE = `<style>
  body { font-family: -apple-system, system-ui, sans-serif; margin: 16px; line-height: 1.55; color: #0f172a; }
  pre { background: #f1f5f9; padding: 12px; border-radius: 8px; overflow-x: auto; white-space: pre-wrap; word-break: break-word; }
  code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; }
  @media (prefers-color-scheme: dark) { body { background: #0b1120; color: #e2e8f0; } pre, code { background: #1e293b; } a { color: #60a5fa; } }
</style>`;

export function buildRunPayload(
  languageId: string,
  filename: string,
  path: string,
  content: string,
  nodes: WorkspaceNode[]
): RunPayload | null {
  switch (languageId) {
    case 'html': {
      const inlined = inlineWorkspaceAssets(content, path, nodes);
      return { kind: 'html', srcDoc: withBridge(inlined), title: filename };
    }
    case 'javascript': {
      const doc = `<!DOCTYPE html><html><head><meta charset="UTF-8" />${CONSOLE_BRIDGE}</head><body><script>
try {
${escapeForScript(content)}
} catch (err) { console.error(err); }
</script></body></html>`;
      return { kind: 'javascript', srcDoc: doc, title: filename };
    }
    case 'json': {
      let text = content;
      let error = '';
      try {
        text = JSON.stringify(JSON.parse(content), null, 2);
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
      }
      const body = error
        ? `<p style="color:#e11d48"><strong>JSON error:</strong> ${escapeHtml(error)}</p><pre>${escapeHtml(content)}</pre>`
        : `<pre>${escapeHtml(text)}</pre>`;
      return {
        kind: 'json',
        srcDoc: `<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${BASE_STYLE}</head><body>${body}</body></html>`,
        title: filename,
      };
    }
    case 'markdown':
      return {
        kind: 'markdown',
        srcDoc: `<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${BASE_STYLE}</head><body>${renderMarkdown(content)}</body></html>`,
        title: filename,
      };
    default:
      return null;
  }
}
