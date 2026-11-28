import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Replace, ReplaceAll, X } from 'lucide-react';

interface FindReplaceBarProps {
  visible: boolean;
  onClose: () => void;
  onQueryChange: (term: string, replaceWith: string, caseSensitive: boolean) => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
}

export function FindReplaceBar({
  visible,
  onClose,
  onQueryChange,
  onFindNext,
  onFindPrev,
  onReplaceOne,
  onReplaceAll,
}: FindReplaceBarProps) {
  const [term, setTerm] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);

  useEffect(() => {
    if (visible) {
      onQueryChange(term, replaceText, caseSensitive);
    }
  }, [visible, term, replaceText, caseSensitive, onQueryChange]);

  if (!visible) return null;

  return (
    <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] px-3 py-2 flex flex-col gap-2 shrink-0">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) onFindPrev();
              else onFindNext();
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          placeholder="Find in file..."
          autoFocus
          className="flex-1 min-w-0 h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={() => setCaseSensitive((v) => !v)}
          title="Match Case"
          className={`min-h-[40px] min-w-[40px] px-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
            caseSensitive
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          Aa
        </button>
        <button
          type="button"
          onClick={onFindPrev}
          title="Previous match"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onFindNext}
          title="Next match"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Close Find & Replace"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={replaceText}
          onChange={(e) => setReplaceText(e.target.value)}
          placeholder="Replace with..."
          className="flex-1 min-w-0 h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={onReplaceOne}
          title="Replace"
          className="min-h-[40px] px-3 flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          <Replace className="w-3.5 h-3.5" />
          <span>Replace</span>
        </button>
        <button
          type="button"
          onClick={onReplaceAll}
          title="Replace All"
          className="min-h-[40px] px-3 flex items-center gap-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 whitespace-nowrap shrink-0"
        >
          <ReplaceAll className="w-3.5 h-3.5" />
          <span>All</span>
        </button>
      </div>
    </div>
  );
}
