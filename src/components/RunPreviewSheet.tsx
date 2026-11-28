import { useEffect, useState } from 'react';
import { ArrowLeft, Play, RefreshCw, Trash2, X } from 'lucide-react';
import { RunPayload, isBridgeMessage, isNavMessage } from '../utils/runner';

interface RunPreviewSheetProps {
  payload: RunPayload | null;
  /** Bumped by the parent on every Run press so the iframe reloads. */
  runId: number;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (href: string) => void;
  onRerun: () => void;
  onClose: () => void;
}

interface ConsoleEntry {
  id: number;
  level: string;
  text: string;
}

/** Full-screen run page. Close (×) returns to the code editor. */
export function RunPreviewSheet({
  payload,
  runId,
  canGoBack,
  onBack,
  onNavigate,
  onRerun,
  onClose,
}: RunPreviewSheetProps) {
  const [tab, setTab] = useState<'preview' | 'console'>('preview');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);

  // Fresh console on each run / page change.
  useEffect(() => {
    setLogs([]);
    setTab(payload && payload.kind === 'javascript' ? 'console' : 'preview');
  }, [runId, payload]);

  useEffect(() => {
    if (!payload) return;
    const onMessage = (e: MessageEvent) => {
      if (isNavMessage(e.data)) {
        onNavigate(e.data.nav);
        return;
      }
      if (!isBridgeMessage(e.data)) return;
      const { level, text } = e.data;
      setLogs((prev) => [...prev.slice(-299), { id: Date.now() + Math.random(), level, text }]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [payload, onNavigate]);

  if (!payload) return null;

  const errorCount = logs.filter((l) => l.level === 'error').length;
  const tabBtn = (active: boolean) =>
    `px-3 min-h-[34px] rounded-lg text-xs font-medium ${
      active
        ? 'bg-blue-600 text-white'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
    }`;
  const iconBtn =
    'min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#0B1120] pt-safe pb-safe">
      <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 min-w-0">
          {canGoBack && (
            <button type="button" onClick={onBack} title="Back" aria-label="Back" className={iconBtn}>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <Play className="w-3.5 h-3.5 text-emerald-500 shrink-0 ml-1" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate max-w-[90px] mr-1">
            {payload.title}
          </span>
          <button type="button" onClick={() => setTab('preview')} className={tabBtn(tab === 'preview')}>
            Result
          </button>
          <button type="button" onClick={() => setTab('console')} className={tabBtn(tab === 'console')}>
            Console{logs.length > 0 ? ` (${logs.length})` : ''}
            {errorCount > 0 && <span className="ml-1 text-rose-400">●</span>}
          </button>
        </div>
        <div className="flex items-center shrink-0">
          {tab === 'console' && (
            <button type="button" onClick={() => setLogs([])} title="Clear console" className={iconBtn}>
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button type="button" onClick={onRerun} title="Run again" aria-label="Run again" className={iconBtn}>
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close and return to editor"
            aria-label="Close"
            className={iconBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {payload.pagePath && (
        <div className="px-3 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-[#0F172A] border-b border-slate-200/70 dark:border-slate-800 truncate">
          {payload.pagePath}
        </div>
      )}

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
