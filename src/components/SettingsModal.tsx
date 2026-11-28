import { ShieldCheck, X } from 'lucide-react';
import { EditorSettings, EditorThemeId, PermissionState } from '../types/editor';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: EditorSettings;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  permissionState: PermissionState;
  onRequestStoragePermission: () => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  permissionState,
  onRequestStoragePermission,
}: SettingsModalProps) {
  if (!isOpen) return null;

  const themes: { id: EditorThemeId; label: string }[] = [
    { id: 'light', label: 'Crisp Light' },
    { id: 'dark', label: 'Yosuke Dark' },
    { id: 'tokyo-night', label: 'Tokyo Night' },
  ];

  const ToggleRow = ({
    label,
    description,
    checked,
    onChange,
  }: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }) => (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Editor Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-slate-200 dark:divide-slate-800">
          {/* Theme */}
          <div className="pb-4 space-y-2.5">
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Theme</div>
            <div className="grid grid-cols-3 gap-2">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: t.id })}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                    settings.theme === t.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div className="py-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Font Size
              </span>
              <span className="font-mono text-sm tabular-nums text-blue-600 dark:text-blue-400">
                {settings.fontSize}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.max(10, settings.fontSize - 1) })}
                className="min-h-[40px] min-w-[44px] rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                -
              </button>
              <input
                type="range"
                min={10}
                max={26}
                value={settings.fontSize}
                onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                className="flex-1 accent-blue-600"
              />
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.min(26, settings.fontSize + 1) })}
                className="min-h-[40px] min-w-[44px] rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                +
              </button>
            </div>
          </div>

          {/* Tab Size */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Indent Size
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Spaces per Tab key press
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[2, 4].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => onUpdateSettings({ tabSize: size })}
                  className={`min-h-[40px] min-w-[48px] px-3 rounded-lg text-xs font-mono font-semibold border ${
                    settings.tabSize === size
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <ToggleRow
            label="Word Wrap"
            description="Wrap long lines to fit viewport width"
            checked={settings.wordWrap}
            onChange={(wordWrap) => onUpdateSettings({ wordWrap })}
          />
          <ToggleRow
            label="Line Numbers"
            description="Display gutter line numbers"
            checked={settings.lineNumbers}
            onChange={(lineNumbers) => onUpdateSettings({ lineNumbers })}
          />
          <ToggleRow
            label="Auto-Complete"
            description="Show language keyword and symbol suggestions"
            checked={settings.autoComplete}
            onChange={(autoComplete) => onUpdateSettings({ autoComplete })}
          />
          <ToggleRow
            label="Quick Symbol Bar"
            description="Show mobile bracket and operator toolbar"
            checked={settings.showAccessoryBar}
            onChange={(showAccessoryBar) => onUpdateSettings({ showAccessoryBar })}
          />

          {/* Android 10-14 Storage Permissions */}
          <div className="pt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>Android 10–14 Storage Access</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Status: {permissionState === 'granted' ? 'Granted' : permissionState === 'web' ? 'Web Workspace Mode' : 'Permission required on Android'}
                </div>
              </div>
              <button
                type="button"
                onClick={onRequestStoragePermission}
                className="min-h-[40px] px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 shrink-0"
              >
                Request Access
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
