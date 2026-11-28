import { FileCode2, FolderOpen, X } from 'lucide-react';

export interface RunOption {
  id: string;
  label: string;
  sub: string;
  kind: 'folder' | 'file';
}

interface RunFolderPickerProps {
  options: RunOption[] | null;
  onPick: (option: RunOption) => void;
  onClose: () => void;
}

export function RunFolderPicker({ options, onPick, onClose }: RunFolderPickerProps) {
  if (!options) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[75vh] flex flex-col rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Run · រើស Folder</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">ជ្រើស Folder ដែលចង់រត់ (index.html / main.jsx / index.js)</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto py-1">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPick(opt)}
              className="w-full min-h-[52px] px-4 py-2 flex items-center gap-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {opt.kind === 'folder' ? (
                <FolderOpen className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              ) : (
                <FileCode2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                  {opt.label}
                </span>
                <span className="block text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {opt.sub}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
