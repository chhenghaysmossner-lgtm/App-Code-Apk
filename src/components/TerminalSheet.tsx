import { useEffect, useRef, useState } from 'react';
import { Terminal as TerminalIcon, Trash2, X } from 'lucide-react';
import { TerminalLine, WorkspaceNode } from '../types/editor';
import { findNodeByPath } from '../utils/workspaceTree';

interface TerminalSheetProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceNodes: WorkspaceNode[];
  onCreateFile: (path: string) => void;
  onCreateFolder: (path: string) => void;
  onDeletePath: (path: string) => void;
  onOpenFilePath: (path: string) => void;
  onExportZip: (name: string) => void;
  onToggleTheme: () => void;
}

export function TerminalSheet({
  isOpen,
  onClose,
  workspaceNodes,
  onCreateFile,
  onCreateFolder,
  onDeletePath,
  onOpenFilePath,
  onExportZip,
  onToggleTheme,
}: TerminalSheetProps) {
  const [cwd, setCwd] = useState<string>('');
  const [input, setInput] = useState('');
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'init-1',
      kind: 'info',
      text: 'Yosuke 陽介 Shell · Type "help" for available commands.',
    },
  ]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines, isOpen]);

  if (!isOpen) return null;

  const pushLine = (kind: TerminalLine['kind'], text: string) => {
    setLines((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, text },
    ]);
  };

  const resolvePath = (arg: string): string => {
    if (!arg || arg === '.') return cwd;
    if (arg === '/') return '';
    if (arg === '..') {
      const parts = cwd.split('/').filter(Boolean);
      parts.pop();
      return parts.join('/');
    }
    const clean = arg.replace(/^\/+|\/+$/g, '');
    return cwd ? `${cwd}/${clean}` : clean;
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    pushLine('input', `${cwd ? `/${cwd}` : '/'} $ ${trimmed}`);

    const [cmd, ...rest] = trimmed.split(/\s+/);
    const arg = rest.join(' ');

    switch (cmd.toLowerCase()) {
      case 'help':
        pushLine(
          'output',
          [
            'Commands:',
            '  ls               List files in current workspace folder',
            '  pwd              Print current workspace path',
            '  cd <dir>         Change directory (.. or / supported)',
            '  cat <file>       Print file contents',
            '  touch <file>     Create new file in workspace',
            '  mkdir <dir>      Create new folder in workspace',
            '  rm <path>        Delete file or folder',
            '  open <file>      Open file in editor',
            '  zip <name>       Export workspace as <name>.zip',
            '  js <expr>        Evaluate JavaScript expression',
            '  theme            Toggle dark/light theme',
            '  date / whoami    Show system date or user',
            '  clear            Clear terminal output',
          ].join('\n')
        );
        break;

      case 'clear':
        setLines([]);
        break;

      case 'pwd':
        pushLine('output', cwd ? `/${cwd}` : '/');
        break;

      case 'whoami':
        pushLine('output', 'yosuke@android');
        break;

      case 'date':
        pushLine('output', new Date().toString());
        break;

      case 'echo':
        pushLine('output', arg);
        break;

      case 'theme':
        onToggleTheme();
        pushLine('info', 'Toggled theme.');
        break;

      case 'ls': {
        let items: WorkspaceNode[] = workspaceNodes;
        if (cwd) {
          const dirNode = findNodeByPath(workspaceNodes, cwd);
          if (!dirNode || dirNode.type !== 'folder') {
            pushLine('error', `Directory not found: /${cwd}`);
            break;
          }
          items = dirNode.children || [];
        }
        if (items.length === 0) {
          pushLine('info', '(empty)');
        } else {
          pushLine(
            'output',
            items.map((n) => (n.type === 'folder' ? `${n.name}/` : n.name)).join('   ')
          );
        }
        break;
      }

      case 'cd': {
        const next = resolvePath(arg);
        if (!next) {
          setCwd('');
          break;
        }
        const target = findNodeByPath(workspaceNodes, next);
        if (!target || target.type !== 'folder') {
          pushLine('error', `cd: no such directory: ${arg}`);
        } else {
          setCwd(next);
        }
        break;
      }

      case 'cat': {
        if (!arg) {
          pushLine('error', 'Usage: cat <filename>');
          break;
        }
        const targetPath = resolvePath(arg);
        const node = findNodeByPath(workspaceNodes, targetPath);
        if (!node || node.type !== 'file') {
          pushLine('error', `cat: file not found: ${arg}`);
        } else {
          pushLine('output', node.content ?? '');
        }
        break;
      }

      case 'touch': {
        if (!arg) {
          pushLine('error', 'Usage: touch <filename>');
          break;
        }
        const targetPath = resolvePath(arg);
        onCreateFile(targetPath);
        pushLine('info', `Created /${targetPath}`);
        break;
      }

      case 'mkdir': {
        if (!arg) {
          pushLine('error', 'Usage: mkdir <foldername>');
          break;
        }
        const targetPath = resolvePath(arg);
        onCreateFolder(targetPath);
        pushLine('info', `Created directory /${targetPath}`);
        break;
      }

      case 'rm': {
        if (!arg) {
          pushLine('error', 'Usage: rm <path>');
          break;
        }
        const targetPath = resolvePath(arg);
        onDeletePath(targetPath);
        pushLine('info', `Removed /${targetPath}`);
        break;
      }

      case 'open': {
        if (!arg) {
          pushLine('error', 'Usage: open <filename>');
          break;
        }
        const targetPath = resolvePath(arg);
        onOpenFilePath(targetPath);
        pushLine('info', `Opening /${targetPath}...`);
        break;
      }

      case 'zip': {
        const zipName = arg || 'workspace.zip';
        onExportZip(zipName.endsWith('.zip') ? zipName : `${zipName}.zip`);
        pushLine('info', `Exporting ${zipName}...`);
        break;
      }

      case 'js': {
        if (!arg) {
          pushLine('error', 'Usage: js <expression>');
          break;
        }
        try {
          const fn = new Function(`"use strict"; return (${arg});`);
          const res = fn();
          pushLine('output', typeof res === 'object' ? JSON.stringify(res, null, 2) : String(res));
        } catch (err) {
          pushLine('error', err instanceof Error ? err.message : String(err));
        }
        break;
      }

      default:
        pushLine('error', `Unknown command: ${cmd}. Type "help".`);
    }
  };

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-[#0B1120] text-slate-100 flex flex-col h-[260px] sm:h-[300px] shrink-0">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#111827] border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <TerminalIcon className="w-3.5 h-3.5 text-blue-400" />
          <span>Terminal</span>
          <span className="font-mono text-slate-500">· {cwd ? `/${cwd}` : '/'}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLines([])}
            title="Clear terminal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close terminal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 py-2 font-mono text-xs leading-relaxed space-y-1"
      >
        {lines.map((line) => (
          <pre
            key={line.id}
            className={`whitespace-pre-wrap break-words ${
              line.kind === 'input'
                ? 'text-blue-400'
                : line.kind === 'error'
                ? 'text-rose-400'
                : line.kind === 'info'
                ? 'text-slate-400'
                : 'text-slate-200'
            }`}
          >
            {line.text}
          </pre>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(input);
          setInput('');
        }}
        className="flex items-center gap-2 px-3 py-2 border-t border-slate-800 bg-[#0F172A]"
      >
        <span className="font-mono text-xs text-blue-400 shrink-0">$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type command (help, ls, touch app.py, js 2+2)..."
          className="flex-1 min-w-0 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          className="px-3 min-h-[34px] rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 shrink-0"
        >
          Run
        </button>
      </form>
    </div>
  );
}
