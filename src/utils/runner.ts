import { WorkspaceNode } from '../types/editor';
import { findNodeByPath } from './workspaceTree';
import {
  ModuleGraphBuilder,
  SCRIPT_FILE_RE,
  buildEntryScript,
  buildRuntimeHead,
  hasLocalImports,
  processHtmlModules,
} from './moduleRunner';

export type RunKind = 'html' | 'javascript' | 'json' | 'markdown' | 'svg' | 'react';

export interface RunPayload {
  kind: RunKind;
  /** Full HTML document to render inside the sandboxed iframe. */
  srcDoc: string;
  /** Short label shown in the header, e.g. "index.html". */
  title: string;
  /** Workspace path of the page being shown (website runs only). */
  pagePath?: string;
}

export interface RunRoot {
  label: string;
  folderPath: string;
  entryPath: string;
  /** html = website (index.html), app = JS/TS/React entry (main.jsx, index.js, ...). */
  kind: 'html' | 'app';
}

export const RUNNABLE_LANGUAGE_IDS = ['html', 'css', 'javascript', 'jsx', 'typescript', 'tsx', 'json', 'markdown'];

export function isRunnableLanguage(languageId: string, filename = ''): boolean {
  if (languageId === 'xml') return /\.svg$/i.test(filename);
  return RUNNABLE_LANGUAGE_IDS.includes(languageId);
}

export function describeUnsupported(languageId: string): string {
  return `Run មិនទាន់គាំទ្រ "${languageId}" ទេ។ គាំទ្រ: HTML/Website, CSS, JavaScript, TypeScript, React (JSX/TSX), SVG, JSON, Markdown និង Folder ទាំងមូល។`;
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

/** Sent by website pages when the visitor taps a link to another workspace page. */
const NAV_BRIDGE = `<script>
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^(https?:|mailto:|tel:|javascript:|\\/\\/)/i.test(href)) return;
    e.preventDefault();
    parent.postMessage({ token: '${BRIDGE_TOKEN}', nav: href }, '*');
  }, true);
})();
<\/script>`;

export function isNavMessage(data: unknown): data is { token: string; nav: string } {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { token?: string }).token === BRIDGE_TOKEN &&
    typeof (data as { nav?: unknown }).nav === 'string'
  );
}

export function isBridgeMessage(data: unknown): data is { token: string; level: string; text: string } {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { token?: string }).token === BRIDGE_TOKEN &&
    typeof (data as { text?: unknown }).text === 'string'
  );
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i);
}

export function resolveRelative(baseDir: string, href: string): string | null {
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

function dataUrlFor(baseDir: string, href: string, nodes: WorkspaceNode[]): string | null {
  const resolved = resolveRelative(baseDir, href);
  if (resolved === null) return null;
  const node = findNodeByPath(nodes, resolved);
  return node && node.type === 'file' && node.dataUrl ? node.dataUrl : null;
}

/** Replace url(...) references to workspace images/fonts with data URLs. */
export function inlineCssUrls(css: string, baseDir: string, nodes: WorkspaceNode[]): string {
  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (whole, q, href) => {
    const data = dataUrlFor(baseDir, href.trim(), nodes);
    return data ? `url("${data}")` : whole;
  });
}

/** Inline workspace CSS/JS/images referenced by the HTML so it works without a server. */
function inlineWorkspaceAssets(html: string, entryPath: string, nodes: WorkspaceNode[]): string {
  const baseDir = dirname(entryPath);
  const readFile = (href: string): { text: string; dir: string } | null => {
    const resolved = resolveRelative(baseDir, href);
    if (resolved === null) return null;
    const node = findNodeByPath(nodes, resolved);
    return node && node.type === 'file' ? { text: node.content ?? '', dir: dirname(resolved) } : null;
  };

  let out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const m = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (!m) return tag;
    const file = readFile(m[1]);
    return file === null ? tag : `<style>\n${inlineCssUrls(file.text, file.dir, nodes)}\n</style>`;
  });

  out = out.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, pre, src, post) => {
    const file = readFile(src);
    if (file === null) return tag;
    const attrs = `${pre} ${post}`.replace(/\s+/g, ' ').trim();
    return `<script${attrs ? ' ' + attrs : ''}>\n${escapeForScript(file.text)}\n</script>`;
  });

  // <style> blocks and style="" attributes
  out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_m, attrs, css) => `<style${attrs}>${inlineCssUrls(css, baseDir, nodes)}</style>`);

  // Images, audio, video, favicons that were imported as data URLs
  out = out.replace(/\b(src|poster|href)\s*=\s*(["'])([^"']+)\2/gi, (whole, attr, q, value) => {
    const data = dataUrlFor(baseDir, value, nodes);
    return data ? `${attr}=${q}${data}${q}` : whole;
  });

  return out;
}

/** Resolve a link clicked inside a website run to a workspace HTML page. */
export function resolvePagePath(currentPage: string, href: string, nodes: WorkspaceNode[]): string | null {
  const resolved = resolveRelative(dirname(currentPage), href);
  if (resolved === null) return null;
  const candidates = [resolved, `${resolved}.html`, `${resolved ? resolved + '/' : ''}index.html`];
  for (const c of candidates) {
    const node = findNodeByPath(nodes, c);
    if (node && node.type === 'file' && /\.html?$/i.test(node.name)) return node.path;
  }
  return null;
}

const APP_ENTRY_RE = /^(main|index|app)\.(m?jsx?|tsx?)$/i;
const APP_ENTRY_ORDER = ['main', 'index', 'app'];

function pickAppEntry(children: WorkspaceNode[]): WorkspaceNode | null {
  const hits = children.filter((c) => c.type === 'file' && APP_ENTRY_RE.test(c.name));
  if (hits.length === 0) return null;
  hits.sort((a, b) => APP_ENTRY_ORDER.indexOf(a.name.split('.')[0].toLowerCase()) - APP_ENTRY_ORDER.indexOf(b.name.split('.')[0].toLowerCase()));
  return hits[0];
}

/**
 * Every folder that can be run as a whole: a website (index.html) or, when no page covers it,
 * a JS/TS/React app (main.jsx, index.js, App.tsx ...).
 */
export function findRunRoots(nodes: WorkspaceNode[]): RunRoot[] {
  const roots: RunRoot[] = [];
  const skip = /^(node_modules|\.git|dist|build)$/;
  const consider = (children: WorkspaceNode[], folderPath: string, underHtmlRoot: boolean) => {
    const pages = children.filter((c) => c.type === 'file' && /\.html?$/i.test(c.name));
    const page = pages.find((c) => /^index\.html?$/i.test(c.name)) || pages[0];
    let covered = underHtmlRoot;
    if (page) {
      roots.push({ label: folderPath || 'Project root', folderPath, entryPath: page.path, kind: 'html' });
      covered = true;
    } else if (!underHtmlRoot) {
      const app = pickAppEntry(children);
      if (app) {
        roots.push({ label: folderPath || 'Project root', folderPath, entryPath: app.path, kind: 'app' });
      }
    }
    for (const c of children) {
      if (c.type === 'folder' && c.children && !skip.test(c.name)) consider(c.children, c.path, covered);
    }
  };
  consider(nodes, '', false);
  return roots;
}

/** Run a JS/TS/React entry file together with every local file it imports. */
export function buildAppPayload(entryPath: string, nodes: WorkspaceNode[]): RunPayload | null {
  const node = findNodeByPath(nodes, entryPath);
  if (!node || node.type !== 'file') return null;
  const builder = new ModuleGraphBuilder(nodes, dirname(entryPath));
  const entryId = builder.addFile(node.path);
  const graph = builder.result();
  const isReact = graph.files.some((f) => f.id === entryId && (f.mode === 'jsx' || f.mode === 'tsx'));
  const srcDoc = `<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${CONSOLE_BRIDGE}${buildRuntimeHead(
    graph
  )}</head><body><div id="root"></div>${buildEntryScript(entryId, isReact)}</body></html>`;
  return {
    kind: isReact ? 'react' : 'javascript',
    srcDoc,
    title: node.name,
    pagePath: node.path,
  };
}

export function buildSitePayload(entryPath: string, nodes: WorkspaceNode[]): RunPayload | null {
  const node = findNodeByPath(nodes, entryPath);
  if (!node || node.type !== 'file') return null;
  if (SCRIPT_FILE_RE.test(node.name)) return buildAppPayload(entryPath, nodes);
  return { kind: 'html', srcDoc: htmlDocument(node.content ?? '', node.path, nodes), title: node.name, pagePath: node.path };
}

/** Inline classic assets, turn module scripts into a blob/import-map graph, add the bridges. */
function htmlDocument(html: string, path: string, nodes: WorkspaceNode[]): string {
  const modules = processHtmlModules(html, path, nodes);
  const inlined = inlineWorkspaceAssets(modules.html, path, nodes);
  return withBridge(inlined, true, modules.head);
}

function withBridge(html: string, withNav = false, extraHead = ''): string {
  const bridge = (withNav ? `${CONSOLE_BRIDGE}${NAV_BRIDGE}` : CONSOLE_BRIDGE) + extraHead;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}\n${bridge}`);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${bridge}</head>`);
  return `${bridge}\n${html}`;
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
    case 'html':
      return { kind: 'html', srcDoc: htmlDocument(content, path, nodes), title: filename, pagePath: path };
    case 'typescript':
      return buildAppPayload(path, nodes);
    case 'javascript': {
      if (hasLocalImports(content)) return buildAppPayload(path, nodes);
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
    case 'jsx':
    case 'tsx':
      if (hasLocalImports(content)) return buildAppPayload(path, nodes);
      return { kind: 'react', srcDoc: buildReactDoc(content, languageId === 'tsx'), title: filename };
    case 'xml': {
      if (!/\.svg$/i.test(filename)) return null;
      const svg = inlineCssUrls(content, dirname(path), nodes);
      return {
        kind: 'svg',
        srcDoc: `<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>html,body{margin:0;min-height:100%;background:#fff}body{display:flex;align-items:center;justify-content:center;min-height:100vh}svg{max-width:100%;height:auto}</style></head><body>${svg}</body></html>`,
        title: filename,
      };
    }
    default:
      return null;
  }
}

function jsonForScript(value: string): string {
  return JSON.stringify(value).replace(/<\//g, '<\\/').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** React/JSX/TSX preview. Loads React and Babel from a CDN, so it needs internet. */
function buildReactDoc(code: string, isTs: boolean): string {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${CONSOLE_BRIDGE}
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.9/babel.min.js"><\/script>
</head><body><div id="root"></div><script>
(function () {
  function fail(err) {
    console.error(err);
    document.getElementById('root').innerHTML = '<pre style="color:#e11d48;white-space:pre-wrap;padding:12px;font-size:12px"></pre>';
    document.querySelector('#root pre').textContent = String((err && (err.stack || err.message)) || err);
  }
  try {
    if (!window.React || !window.ReactDOM || !window.Babel) {
      throw new Error('React/Babel could not load. This preview needs an internet connection.');
    }
    var src = ${jsonForScript(code)};
    src = src.replace(/^\\s*import[\\s\\S]*?from\\s*['"][^'"]+['"];?[ \\t]*$/gm, '').replace(/^\\s*import\\s*['"][^'"]+['"];?[ \\t]*$/gm, '');
    var defName = null;
    src = src.replace(/export\\s+default\\s+(function|class)\\s+(\\w+)/, function (m, kind, name) { defName = name; return kind + ' ' + name; });
    if (!defName) src = src.replace(/export\\s+default\\s+(\\w+)\\s*;?/, function (m, name) { defName = name; return ''; });
    if (!defName) { src = src.replace(/export\\s+default\\s+/, 'var __DefaultExport = '); defName = '__DefaultExport'; }
    src = src.replace(/\\bexport\\s+(?=(const|let|var|function|class|interface|type|enum)\\b)/g, '');
    var out = Babel.transform(src, {
      presets: [${isTs ? "['typescript', { isTSX: true, allExtensions: true }], " : ''}'react'],
      filename: 'app.${isTs ? 'tsx' : 'jsx'}'
    }).code;
    var hooks = 'const { useState, useEffect, useRef, useMemo, useCallback, useReducer, useContext, useLayoutEffect, createContext, Fragment } = React;';
    var App = new Function('React', 'ReactDOM', hooks + '\\n' + out + '\\n;return typeof ' + defName + ' !== "undefined" ? ' + defName + ' : null;')(window.React, window.ReactDOM);
    if (!App) throw new Error('No default export found. Add: export default function App() { ... }');
    ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
  } catch (err) { fail(err); }
})();
<\/script></body></html>`;
}
