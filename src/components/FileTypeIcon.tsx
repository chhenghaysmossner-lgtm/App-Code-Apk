import { detectLanguageByFilename } from '../utils/languages';

interface FileTypeIconProps {
  filename: string;
  className?: string;
}

const BADGE_STYLES: Record<string, { label: string; colorClass: string }> = {
  html: { label: 'HT', colorClass: 'text-orange-600 dark:text-orange-400 bg-orange-500/10' },
  css: { label: 'CS', colorClass: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
  javascript: { label: 'JS', colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
  jsx: { label: 'JX', colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
  typescript: { label: 'TS', colorClass: 'text-blue-600 dark:text-blue-400 bg-blue-500/10' },
  tsx: { label: 'TX', colorClass: 'text-blue-600 dark:text-blue-400 bg-blue-500/10' },
  python: { label: 'PY', colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
  java: { label: 'JV', colorClass: 'text-red-600 dark:text-red-400 bg-red-500/10' },
  kotlin: { label: 'KT', colorClass: 'text-violet-600 dark:text-violet-400 bg-violet-500/10' },
  cpp: { label: 'C+', colorClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' },
  csharp: { label: 'C#', colorClass: 'text-purple-600 dark:text-purple-400 bg-purple-500/10' },
  php: { label: 'PH', colorClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' },
  json: { label: '{}', colorClass: 'text-yellow-700 dark:text-yellow-400 bg-yellow-500/10' },
  xml: { label: 'XM', colorClass: 'text-teal-600 dark:text-teal-400 bg-teal-500/10' },
  yaml: { label: 'YM', colorClass: 'text-rose-600 dark:text-rose-400 bg-rose-500/10' },
  markdown: { label: 'MD', colorClass: 'text-slate-700 dark:text-slate-300 bg-slate-500/10' },
  sql: { label: 'SQ', colorClass: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10' },
  dart: { label: 'DT', colorClass: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10' },
  go: { label: 'GO', colorClass: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
  rust: { label: 'RS', colorClass: 'text-orange-700 dark:text-orange-400 bg-orange-500/10' },
  swift: { label: 'SW', colorClass: 'text-orange-600 dark:text-orange-400 bg-orange-500/10' },
  shell: { label: '$_', colorClass: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10' },
  ruby: { label: 'RB', colorClass: 'text-rose-600 dark:text-rose-400 bg-rose-500/10' },
  lua: { label: 'LU', colorClass: 'text-blue-700 dark:text-blue-400 bg-blue-500/10' },
  toml: { label: 'TM', colorClass: 'text-slate-600 dark:text-slate-300 bg-slate-500/10' },
  groovy: { label: 'GR', colorClass: 'text-teal-600 dark:text-teal-400 bg-teal-500/10' },
  dockerfile: { label: 'DK', colorClass: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
};

export function FileTypeIcon({ filename, className = '' }: FileTypeIconProps) {
  const lang = detectLanguageByFilename(filename);
  const style = BADGE_STYLES[lang.id] || {
    label: lang.shortTag.slice(0, 2),
    colorClass: 'text-slate-600 dark:text-slate-300 bg-slate-500/10',
  };

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center w-6 h-5 rounded-md font-mono text-[10px] font-bold tracking-tight shrink-0 ${style.colorClass} ${className}`}
    >
      {style.label}
    </span>
  );
}
