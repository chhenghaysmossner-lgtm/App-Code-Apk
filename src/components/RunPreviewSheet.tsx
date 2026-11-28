import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Play, RefreshCw, Trash2, X } from 'lucide-react';
import { RunPayload, isBridgeMessage } from '../utils/runner';

interface RunPreviewSheetProps {
  payload: RunPayload | null;
  /** Bumped by the parent on every Run press so the iframe reloads. */
  runId: number;
  onRerun: () => void;
  onClose: () => void;
}

interface ConsoleEntry {
  id: number;
  level: string;
  text: string;
}

export function RunPreviewSheet({ payload, runId, onRerun, onClose }: RunPreviewSheetProps) {
  const [tab, setTab] = useState<'preview' | 'console'>('preview');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [expanded, setExpanded] = useState(false);

  // Fresh console and preview tab on each run.
  useEffect(() => {
    setLogs([]);
    if (payload) setTab(payload.kind === 'javascript' ? 'console' : 'preview');
  }, [runId, payload]);

  useEffect(() => {
    if (!payload) return;
    const onMessage = (e: MessageEvent) => {
      if (!isBridgeMessage(e.data)) return;
      const { level, text } = e.data;
      setLogs((prev) => [...prev.slice(-299), { id: Date.now() + Math.random(), level, text }]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [payload]);

  if (!payload) return null;

  const errorCount = logs.filter((l) => l.level === 'error').length;

  return (
    <div
      className={`border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] flex flex-col shrink-0 ${
        expanded ? 'fixed inset-0 z-50 pt-safe pb-safe' : 'h-[48vh]'
      }`}
    >
      <div className="flex items-center justify-between px-2 py-1 bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 min-w-0">
          <Play className="w-3.5 h-3.5 text-emerald-500 shrink-0 ml-1" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate max-w-[110px] mr-1">
            {payload.title}
          </span>
          <button
            type="button"
            onClick={() => setTab('preview')}
            className={`px-2.5 min-h-[32px] rounded-lg text-xs font-medium ${
              tab === 'preview'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            Result
          </button>
          <button
            type="button"
            onClick={() => setTab('console')}
            className={`px-2.5 min-h-[32px] rounded-lg text-xs font-medium ${
              tab === 'console'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            Console{logs.length > 0 ? ` (${logs.length})` : ''}
            {errorCount > 0 && <span className="ml-1 text-rose-400">●</span>}
          </button>
        </div>
        <div className="flex items-center shrink-0">
          {tab === 'console' && (
            <button
              type="button"
              onClick={() => setLogs([])}
              title="Clear console"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onRerun}
            title="Run again"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Exit full screen' : 'Full screen'}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative">
        {/* Keep the iframe mounted so scripts keep running while Console is shown. */}
        <iframe
          key={runId}
          title="Run result"
          sandbox="allow-scripts allow-modals allow-forms allow-popups"
          srcDoc={payload.srcDoc}
          className={`absolute inset-0 w-full h-full bg-white ${tab === 'preview' ? '' : 'invisible'}`}
        />
        {tab === 'console' && (
          <div className="absolute inset-0 overflow-y-auto bg-[#0B1120] px-3 py-2 font-mono text-xs leading-relaxed space-y-1">
            {logs.length === 0 ? (
              <p className="text-slate-500">No console output.</p>
            ) : (
              logs.map((l) => (
                <pre
                  key={l.id}
                  className={`whitespace-pre-wrap break-words ${
                    l.level === 'error'
                      ? 'text-rose-400'
                      : l.level === 'warn'
                      ? 'text-amber-300'
                      : 'text-slate-200'
                  }`}
                >
                  {l.text}
                </pre>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
