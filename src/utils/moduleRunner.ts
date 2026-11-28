import { WorkspaceNode } from '../types/editor';
import { findNodeByPath } from './workspaceTree';
import { dirname, resolveRelative, inlineCssUrls } from './runner';

/**
 * Folder-aware runner for JavaScript / TypeScript / React projects.
 *
 * Every local file reachable through import / export-from / import() is collected from the
 * workspace, bare imports are rewritten, and the whole graph is loaded inside the sandboxed
 * iframe through blob: modules + an import map. No server or bundler is needed.
 *   - .js .mjs .jsx .ts .tsx  -> ES modules (JSX / TS compiled by Babel standalone, needs internet)
 *   - .css (and CSS @import)  -> injected as <style>
 *   - .json                   -> default export
 *   - images / fonts / audio  -> default export = data: URL
 *   - react, react-dom        -> shimmed to the UMD build (needs internet)
 */

export interface ModuleFile {
  id: string;
  mode: 'raw' | 'jsx' | 'ts' | 'tsx';
  code: string;
}

export interface ModuleGraph {
  files: ModuleFile[];
  missing: string[];
  needsReact: boolean;
  needsBabel: boolean;
}

export const SCRIPT_FILE_RE = /\.(m?jsx?|tsx?)$/i;
const RESOLVE_EXTS = ['', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.json', '.css'];
const RESOLVE_INDEX = ['/index.js', '/index.jsx', '/index.ts', '/index.tsx'];
const REACT_SPECS = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client'];

const IMPORT_RE =
  /(\bimport\s+(?:[\w$*{}\s,]+?\s+from\s+)?|\bexport\s+(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s+from\s+|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g;

function jsString(value: string): string {
  return JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** True when the code imports another local file (./ ../ or /). */
export function hasLocalImports(code: string): boolean {
  IMPORT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = IMPORT_RE.exec(code))) {
    if (/^(\.{1,2}\/|\/)/.test(m[3]) || m[3] === '.' || m[3] === '..') return true;
  }
  return false;
}

function modeFor(path: string, code: string): ModuleFile['mode'] {
  if (/\.tsx$/i.test(path)) return 'tsx';
  if (/\.ts$/i.test(path)) return 'ts';
  if (/\.jsx$/i.test(path)) return 'jsx';
  if (/(return|=>|\()\s*\(?\s*<[A-Za-z>]/.test(code)) return 'jsx';
  return 'raw';
}

function inlineCssImports(css: string, dir: string, nodes: WorkspaceNode[], depth = 0): string {
  if (depth > 5) return css;
  return css.replace(/@import\s+(?:url\(\s*)?(['"]?)([^'")\s;]+)\1\s*\)?[^;]*;/gi, (whole, _q, href) => {
    const resolved = resolveRelative(dir, href);
    if (resolved === null) return whole;
    const node = findNodeByPath(nodes, resolved);
    if (!node || node.type !== 'file') return whole;
    return inlineCssImports(node.content ?? '', dirname(resolved), nodes, depth + 1);
  });
}

export class ModuleGraphBuilder {
  private ids = new Map<string, string>();
  private files: ModuleFile[] = [];
  private missing: string[] = [];
  private needsReact = false;
  private needsBabel = false;
  private counter = 0;

  constructor(private nodes: WorkspaceNode[], private rootDir: string) {}

  private resolveFile(fromDir: string, spec: string): string | null {
    const bases: string[] = [];
    if (spec.startsWith('/')) {
      const fromRoot = resolveRelative(this.rootDir, spec.slice(1));
      if (fromRoot !== null) bases.push(fromRoot);
    }
    const plain = resolveRelative(fromDir, spec);
    if (plain !== null) bases.push(plain);
    for (const base of bases) {
      for (const ext of RESOLVE_EXTS) {
        const node = findNodeByPath(this.nodes, base + ext);
        if (node && node.type === 'file') return node.path;
      }
      for (const idx of RESOLVE_INDEX) {
        const node = findNodeByPath(this.nodes, base + idx);
        if (node && node.type === 'file') return node.path;
      }
    }
    return null;
  }

  /** Rewrite import specifiers in `code` and register every local dependency. */
  rewrite(code: string, fromDir: string, owner: string): string {
    return code.replace(IMPORT_RE, (whole, head: string, quote: string, spec: string) => {
      let next: string | null = null;
      if (/^(\.{1,2}\/|\/)/.test(spec) || spec === '.' || spec === '..') {
        const target = this.resolveFile(fromDir, spec);
        if (target) next = this.addFile(target);
        else this.missing.push(`រកមិនឃើញ file: ${spec} (ក្នុង ${owner})`);
      } else if (/^(https?:|data:|blob:)/i.test(spec)) {
        return whole;
      } else if (REACT_SPECS.includes(spec)) {
        this.needsReact = true;
        return whole;
      } else {
        next = `https://esm.sh/${spec}?external=react,react-dom`;
      }
      return next === null ? whole : `${head}${quote}${next}${quote}`;
    });
  }

  /** Register a workspace file as a module and return its import-map id. */
  addFile(path: string): string {
    const known = this.ids.get(path);
    if (known) return known;
    const node = findNodeByPath(this.nodes, path);
    const base = (path.split('/').pop() || 'file').replace(/[^\w.-]/g, '_');
    const id = `yosuke-mod:/${this.counter++}/${base}`;
    this.ids.set(path, id);
    const entry: ModuleFile = { id, mode: 'raw', code: '' };
    this.files.push(entry);
    if (!node || node.type !== 'file') return id;

    const dir = dirname(path);
    const text = node.content ?? '';

    if (SCRIPT_FILE_RE.test(path)) {
      entry.mode = modeFor(path, text);
      if (entry.mode !== 'raw') this.needsBabel = true;
      if (entry.mode === 'jsx' || entry.mode === 'tsx') this.needsReact = true;
      entry.code = this.rewrite(text, dir, path);
    } else if (/\.css$/i.test(path)) {
      const css = inlineCssUrls(inlineCssImports(text, dir, this.nodes), dir, this.nodes);
      const isModule = /\.module\.css$/i.test(path);
      entry.code =
        `var s=document.createElement('style');s.setAttribute('data-file',${jsString(path)});` +
        `s.textContent=${jsString(css)};document.head.appendChild(s);` +
        (isModule
          ? 'export default new Proxy({}, { get: function (_, k) { return typeof k === "string" ? k : undefined; } });'
          : `export default ${jsString(css)};`);
    } else if (/\.json$/i.test(path)) {
      let ok = true;
      try {
        JSON.parse(text);
      } catch {
        ok = false;
      }
      entry.code = ok ? `export default ${text};` : `throw new Error(${jsString('JSON មិនត្រឹមត្រូវ: ' + path)});`;
    } else if (node.dataUrl) {
      entry.code = `export default ${jsString(node.dataUrl)};`;
    } else {
      entry.code = `export default ${jsString(text)};`;
    }
    return id;
  }

  result(): ModuleGraph {
    return {
      files: this.files,
      missing: this.missing,
      needsReact: this.needsReact,
      needsBabel: this.needsBabel,
    };
  }
}

const UMD_TAGS = `<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"><\/script>`;
const BABEL_TAG =
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.9/babel.min.js"><\/script>';

/** Runs in the iframe <head>: compiles JSX/TS, builds blob modules and the import map. */
const RUNTIME_SOURCE = `(function () {
  var FILES = __FILES__;
  var MISSING = __MISSING__;
  window.process = window.process || { env: { NODE_ENV: 'development' } };
  MISSING.forEach(function (m) { console.error(m); });
  function blob(code) { return URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); }
  var imports = {};
  var R = window.React, D = window.ReactDOM;
  if (R) {
    var names = Object.keys(R).filter(function (k) { return /^[A-Za-z_$][\\w$]*$/.test(k) && k !== 'default'; });
    imports['react'] = blob('var R=window.React;export default R;' + names.map(function (k) { return 'export var ' + k + '=R.' + k + ';'; }).join(''));
    var rt = 'var R=window.React;export var Fragment=R.Fragment;' +
      'export function jsx(t,p,k){var q={};for(var a in p)if(a!=="children")q[a]=p[a];if(k!==undefined)q.key=k;' +
      'var c=p&&p.children;return c===undefined?R.createElement(t,q):Array.isArray(c)?R.createElement.apply(R,[t,q].concat(c)):R.createElement(t,q,c);}' +
      'export var jsxs=jsx;export var jsxDEV=jsx;';
    imports['react/jsx-runtime'] = blob(rt);
    imports['react/jsx-dev-runtime'] = imports['react/jsx-runtime'];
  }
  if (D) {
    var dom = 'var D=window.ReactDOM;export default D;export var createPortal=D.createPortal,flushSync=D.flushSync;' +
      'export function createRoot(e,o){window.__yosukeMounted=true;return D.createRoot(e,o);}' +
      'export function hydrateRoot(e,n,o){window.__yosukeMounted=true;return D.hydrateRoot(e,n,o);}' +
      'export function render(a,b){window.__yosukeMounted=true;return D.render(a,b);}';
    imports['react-dom'] = blob(dom);
    imports['react-dom/client'] = imports['react-dom'];
  }
  FILES.forEach(function (f) {
    var code = f.code;
    if (f.mode !== 'raw') {
      try {
        if (!window.Babel) throw new Error('Babel could not load. JSX/TypeScript needs an internet connection.');
        var presets = f.mode === 'jsx' ? [['react', { runtime: 'automatic' }]]
          : f.mode === 'ts' ? [['typescript', { allExtensions: true }]]
          : [['typescript', { isTSX: true, allExtensions: true }], ['react', { runtime: 'automatic' }]];
        code = Babel.transform(code, { presets: presets, sourceType: 'module', filename: 'file.' + f.mode }).code;
      } catch (err) {
        console.error(f.id.split('/').pop() + ': ' + (err && err.message ? err.message : err));
        code = 'throw new Error(' + JSON.stringify(String(err && err.message ? err.message : err)) + ');';
      }
    }
    imports[f.id] = blob(code);
  });
  var map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: imports });
  document.head.appendChild(map);
})();`;

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/<\//g, '<\\/').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** The <head> markup (React/Babel tags + runtime) for a graph. Empty when nothing needs it. */
export function buildRuntimeHead(graph: ModuleGraph): string {
  if (graph.files.length === 0 && !graph.needsReact) return '';
  const src = RUNTIME_SOURCE.replace('__FILES__', () => jsonForScript(graph.files)).replace('__MISSING__', () =>
    jsonForScript(graph.missing)
  );
  const tags = `${graph.needsReact ? UMD_TAGS : ''}${graph.needsBabel ? BABEL_TAG : ''}`;
  return `\n${tags}\n<script>${src.replace(/<\/script/gi, '<\\/script')}<\/script>`;
}

/** Script that loads the entry module; React components exported by default are mounted. */
export function buildEntryScript(entryId: string, autoMount: boolean): string {
  return `<script>
import(${jsString(entryId)}).then(function (m) {
  ${
    autoMount
      ? `if (!window.__yosukeMounted && m && m.default && window.React && window.ReactDOM) {
    var root = document.getElementById('root');
    if (!root) { root = document.createElement('div'); root.id = 'root'; document.body.appendChild(root); }
    window.ReactDOM.createRoot(root).render(window.React.createElement(m.default));
  }`
      : ''
  }
}).catch(function (e) { console.error(e && e.stack ? e.stack : String(e)); });
<\/script>`;
}

/** Convert <script type="module"> tags of an HTML page into graph entries. */
export function processHtmlModules(
  html: string,
  entryPath: string,
  nodes: WorkspaceNode[]
): { html: string; head: string } {
  const baseDir = dirname(entryPath);
  const builder = new ModuleGraphBuilder(nodes, baseDir);
  let inlineCount = 0;
  const out = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tag, attrs: string, body: string) => {
    if (!/\btype\s*=\s*["']?module["']?/i.test(attrs)) return tag;
    const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (src) {
      const resolved = /^(https?:|data:|blob:|\/\/)/i.test(src[1]) ? null : resolveRelative(baseDir, src[1]);
      let target: string | null = null;
      if (resolved !== null) {
        const absolute = src[1].startsWith('/') ? resolveRelative(baseDir, src[1].slice(1)) : null;
        for (const cand of [absolute, resolved]) {
          if (cand === null) continue;
          const node = findNodeByPath(nodes, cand);
          if (node && node.type === 'file') {
            target = node.path;
            break;
          }
        }
      }
      if (!target) return tag;
      const id = builder.addFile(target);
      return `<script type="module">import ${jsString(id)};</script>`;
    }
    inlineCount += 1;
    const code = builder.rewrite(body, baseDir, `${entryPath} (inline ${inlineCount})`);
    return `<script type="module">${code.replace(/<\/script/gi, '<\\/script')}</script>`;
  });
  return { html: out, head: buildRuntimeHead(builder.result()) };
}
