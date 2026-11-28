import {
  Archive,
  Clock,
  Command,
  FilePlus2,
  FolderOpen,
  FolderUp,
  HelpCircle,
  Palette,
  Settings,
  Terminal,
} from 'lucide-react';
import { RecentFileItem } from '../types/editor';
import { getLanguageById } from '../utils/languages';

interface WelcomeScreenProps {
  recentFiles: RecentFileItem[];
  onNewFile: () => void;
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onOpenZip: () => void;
  onOpenTerminal: () => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  onOpenRecent: (item: RecentFileItem) => void;
  onClearRecents: () => void;
}

export function WelcomeScreen({
  recentFiles,
  onNewFile,
  onOpenFile,
  onOpenFolder,
  onOpenZip,
  onOpenTerminal,
  onOpenCommandPalette,
  onOpenSettings,
  onToggleTheme,
  onOpenHelp,
  onOpenRecent,
  onClearRecents,
}: WelcomeScreenProps) {
  const actions = [
    { id: 'new', label: 'New file', icon: FilePlus2, onClick: onNewFile, primary: true },
    { id: 'open-file', label: 'Open file', icon: FolderUp, onClick: onOpenFile },
    { id: 'open-folder', label: 'Open folder', icon: FolderOpen, onClick: onOpenFolder },
    { id: 'open-zip', label: 'Open ZIP', icon: Archive, onClick: onOpenZip },
    { id: 'terminal', label: 'Terminal', icon: Terminal, onClick: onOpenTerminal },
    { id: 'palette', label: 'Command Palette', icon: Command, onClick: onOpenCommandPalette },
    { id: 'settings', label: 'Settings', icon: Settings, onClick: onOpenSettings },
    { id: 'theme', label: 'Change Theme', icon: Palette, onClick: onToggleTheme },
    { id: 'help', label: 'Help', icon: HelpCircle, onClick: onOpenHelp },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-10">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Brand Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
            <img
              src="/assets/logo.png"
              alt="Yosuke 陽介 logo"
              className="w-12 h-12 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Yosuke 陽介
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Offline Mobile Code Editor · 30+ Languages · ZIP & Workspace
            </p>
          </div>
        </div>

        {/* Acode-style Quick Actions Grid */}
        <section aria-label="Quick start actions" className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Start
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={action.onClick}
                  className={`min-h-[52px] px-4 py-3 rounded-xl flex items-center gap-3 text-left text-sm font-medium transition-colors border ${
                    action.primary
                      ? 'bg-blue-600 hover:bg-blue-500 text-white border-blue-600'
                      : 'bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      action.primary ? 'text-white' : 'text-blue-600 dark:text-blue-400'
                    }`}
                  />
                  <span className="truncate">{action.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Files */}
        <section aria-label="Recent files" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              <span>Recent Files</span>
            </div>
            {recentFiles.length > 0 && (
              <button
                type="button"
                onClick={onClearRecents}
                className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 min-h-[36px] px-2"
              >
                Clear
              </button>
            )}
          </div>

          {recentFiles.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-6 text-sm text-slate-500 dark:text-slate-400">
              No recent files yet. Create a new file, open a folder, or extract a .zip archive to start editing.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
              {recentFiles.map((item) => {
                const lang = getLanguageById(item.languageId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenRecent(item)}
                    className="w-full min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.path} · {lang.label}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-blue-600 dark:text-blue-400 shrink-0">
                      {lang.shortTag}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
