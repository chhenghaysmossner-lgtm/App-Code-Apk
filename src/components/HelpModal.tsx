import { X } from 'lucide-react';
import { LANGUAGES } from '../utils/languages';
import { APP_VERSION } from '../version';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Help · Yosuke 陽介 <span className="text-xs font-normal text-slate-400">v{APP_VERSION}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-sm text-slate-700 dark:text-slate-300">
          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Explorer & Multi-Project View
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Use the top-left hamburger menu to show or hide the File Explorer. Switch between projects with the dropdown, add new files or folders from the Explorer header, and use the ⋮ menu on any row to Rename, Duplicate, Download, Compress to .zip, or Delete.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              ZIP Archives & Auto-Save
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Tap Import .zip in Explorer to extract any archive into a new project. Edits auto-save locally to IndexedDB with a Saved indicator, and you can export any single file or the entire project as a .zip via the top Export menu.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Shortcuts
            </h3>
            <div className="text-xs font-mono space-y-1 text-slate-600 dark:text-slate-400">
              <div>Ctrl/Cmd + S · Save active file</div>
              <div>Ctrl/Cmd + F · Find & Replace</div>
              <div>Ctrl/Cmd + Shift + P · Command Palette</div>
              <div>Ctrl/Cmd + N · New File</div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Supported Languages ({LANGUAGES.length})
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {LANGUAGES.map((l) => l.label).join(' · ')}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
