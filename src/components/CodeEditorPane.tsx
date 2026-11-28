import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Compartment, EditorState, Extension } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completeAnyWord,
  completionKeymap,
} from '@codemirror/autocomplete';
import {
  SearchQuery,
  findNext,
  findPrevious,
  highlightSelectionMatches,
  replaceAll,
  replaceNext,
  setSearchQuery,
} from '@codemirror/search';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorSettings, EditorThemeId } from '../types/editor';
import { getKeywordCompletionSource, getLanguageById } from '../utils/languages';

export interface CodeEditorHandle {
  undo: () => void;
  redo: () => void;
  insertText: (snippet: string) => void;
  focus: () => void;
  applySearch: (term: string, replaceWith: string, caseSensitive: boolean) => void;
  findNextMatch: () => void;
  findPrevMatch: () => void;
  replaceOne: () => void;
  replaceAllMatches: () => void;
}

interface CodeEditorPaneProps {
  tabId: string;
  value: string;
  languageId: string;
  settings: EditorSettings;
  onChange: (newValue: string) => void;
  onCursorChange?: (line: number, col: number) => void;
  onSaveRequest?: () => void;
  onOpenFind?: () => void;
}

function buildThemeExtension(theme: EditorThemeId, fontSize: number): Extension {
  const baseTypo = EditorView.theme({
    '&': {
      fontSize: `${fontSize}px`,
      height: '100%',
    },
    '.cm-content': {
      fontFamily: 'var(--font-mono)',
      paddingTop: '12px',
      paddingBottom: '48px',
    },
    '.cm-gutters': {
      fontFamily: 'var(--font-mono)',
      fontSize: `${Math.max(11, fontSize - 2)}px`,
      borderRight: '1px solid rgba(148, 163, 184, 0.16)',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 12px',
      minWidth: '40px',
    },
  });

  if (theme === 'tokyo-night') {
    return [
      oneDark,
      baseTypo,
      EditorView.theme(
        {
          '&': { backgroundColor: '#0F172A', color: '#E2E8F0' },
          '.cm-gutters': { backgroundColor: '#0B1120', color: '#64748B' },
          '.cm-activeLine': { backgroundColor: 'rgba(56, 189, 248, 0.08)' },
          '.cm-activeLineGutter': { backgroundColor: 'rgba(56, 189, 248, 0.12)', color: '#93C5FD' },
        },
        { dark: true }
      ),
    ];
  }

  if (theme === 'dark') {
    return [
      oneDark,
      baseTypo,
      EditorView.theme(
        {
          '&': { backgroundColor: '#0B1120', color: '#E2E8F0' },
          '.cm-gutters': { backgroundColor: '#0B1120', color: '#475569' },
          '.cm-activeLine': { backgroundColor: 'rgba(37, 99, 235, 0.10)' },
          '.cm-activeLineGutter': { backgroundColor: 'rgba(37, 99, 235, 0.14)', color: '#CBD5E1' },
        },
        { dark: true }
      ),
    ];
  }

  // Crisp Google AI Studio Light Theme
  return [
    syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
    baseTypo,
    EditorView.theme(
      {
        '&': { backgroundColor: '#FFFFFF', color: '#1E293B' },
        '.cm-gutters': { backgroundColor: '#FFFFFF', color: '#94A3B8', borderRight: '1px solid #F1F5F9' },
        '.cm-activeLine': { backgroundColor: 'rgba(26, 115, 232, 0.05)' },
        '.cm-activeLineGutter': { backgroundColor: 'rgba(26, 115, 232, 0.08)', color: '#1A73E8' },
        '.cm-cursor': { borderLeftColor: '#1A73E8' },
      },
      { dark: false }
    ),
  ];
}

const ACCESSORY_KEYS = ['Tab', '{', '}', '(', ')', '[', ']', ';', '"', "'", '<', '>', '/', '=', ':'];

export const CodeEditorPane = forwardRef<CodeEditorHandle, CodeEditorPaneProps>(
  function CodeEditorPane(
    {
      tabId,
      value,
      languageId,
      settings,
      onChange,
      onCursorChange,
      onSaveRequest,
      onOpenFind,
    },
    ref
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const onChangeRef = useRef(onChange);
    const onCursorRef = useRef(onCursorChange);
    const onSaveRef = useRef(onSaveRequest);
    const onOpenFindRef = useRef(onOpenFind);

    onChangeRef.current = onChange;
    onCursorRef.current = onCursorChange;
    onSaveRef.current = onSaveRequest;
    onOpenFindRef.current = onOpenFind;

    const languageComp = useRef(new Compartment());
    const themeComp = useRef(new Compartment());
    const wrapComp = useRef(new Compartment());
    const lineNumComp = useRef(new Compartment());
    const tabSizeComp = useRef(new Compartment());
    const autoComp = useRef(new Compartment());

    const buildLanguageExt = (langId: string): Extension => {
      const def = getLanguageById(langId);
      return def.createExtension();
    };

    const buildAutoCompleteExt = (enabled: boolean, langId: string): Extension => {
      if (!enabled) return [];
      const kwSource = getKeywordCompletionSource(langId);
      const override = kwSource ? [kwSource, completeAnyWord] : [completeAnyWord];
      return autocompletion({
        override,
        activateOnTyping: true,
        maxRenderedOptions: 14,
      });
    };

    useEffect(() => {
      if (!hostRef.current) return;

      const state = EditorState.create({
        doc: value,
        extensions: [
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          foldGutter(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSelectionMatches(),
          languageComp.current.of(buildLanguageExt(languageId)),
          themeComp.current.of(buildThemeExtension(settings.theme, settings.fontSize)),
          wrapComp.current.of(settings.wordWrap ? EditorView.lineWrapping : []),
          lineNumComp.current.of(settings.lineNumbers ? lineNumbers() : []),
          tabSizeComp.current.of(EditorState.tabSize.of(settings.tabSize)),
          autoComp.current.of(buildAutoCompleteExt(settings.autoComplete, languageId)),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
            indentWithTab,
            {
              key: 'Mod-s',
              run: () => {
                onSaveRef.current?.();
                return true;
              },
            },
            {
              key: 'Mod-f',
              run: () => {
                onOpenFindRef.current?.();
                return true;
              },
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const pos = update.state.selection.main.head;
              const line = update.state.doc.lineAt(pos);
              onCursorRef.current?.(line.number, pos - line.from + 1);
            }
          }),
        ],
      });

      const view = new EditorView({
        state,
        parent: hostRef.current,
      });
      viewRef.current = view;

      const pos = view.state.selection.main.head;
      const line = view.state.doc.lineAt(pos);
      onCursorRef.current?.(line.number, pos - line.from + 1);

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tabId]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const currentDoc = view.state.doc.toString();
      if (currentDoc !== value) {
        view.dispatch({
          changes: { from: 0, to: currentDoc.length, insert: value },
        });
      }
    }, [value]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: [
          languageComp.current.reconfigure(buildLanguageExt(languageId)),
          autoComp.current.reconfigure(buildAutoCompleteExt(settings.autoComplete, languageId)),
        ],
      });
    }, [languageId, settings.autoComplete]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: themeComp.current.reconfigure(buildThemeExtension(settings.theme, settings.fontSize)),
      });
    }, [settings.theme, settings.fontSize]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: [
          wrapComp.current.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
          lineNumComp.current.reconfigure(settings.lineNumbers ? lineNumbers() : []),
          tabSizeComp.current.reconfigure(EditorState.tabSize.of(settings.tabSize)),
        ],
      });
    }, [settings.wordWrap, settings.lineNumbers, settings.tabSize]);

    useImperativeHandle(ref, () => ({
      undo: () => {
        if (viewRef.current) {
          undo(viewRef.current);
          viewRef.current.focus();
        }
      },
      redo: () => {
        if (viewRef.current) {
          redo(viewRef.current);
          viewRef.current.focus();
        }
      },
      insertText: (snippet: string) => {
        const view = viewRef.current;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        const text = snippet === 'Tab' ? ' '.repeat(settings.tabSize) : snippet;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        view.focus();
      },
      focus: () => {
        viewRef.current?.focus();
      },
      applySearch: (term: string, replaceWith: string, caseSensitive: boolean) => {
        const view = viewRef.current;
        if (!view) return;
        const query = new SearchQuery({
          search: term,
          replace: replaceWith,
          caseSensitive,
        });
        view.dispatch({ effects: setSearchQuery.of(query) });
      },
      findNextMatch: () => {
        if (viewRef.current) findNext(viewRef.current);
      },
      findPrevMatch: () => {
        if (viewRef.current) findPrevious(viewRef.current);
      },
      replaceOne: () => {
        if (viewRef.current) replaceNext(viewRef.current);
      },
      replaceAllMatches: () => {
        if (viewRef.current) replaceAll(viewRef.current);
      },
    }));

    return (
      <div className="flex flex-col h-full w-full overflow-hidden">
        <div ref={hostRef} className="flex-1 min-h-0 w-full overflow-hidden" />
        {settings.showAccessoryBar && (
          <div
            className="flex items-center gap-1 px-2 py-1 overflow-x-auto border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] shrink-0"
            aria-label="Quick symbol bar"
          >
            {ACCESSORY_KEYS.map((symbol) => (
              <button
                key={symbol}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const view = viewRef.current;
                  if (!view) return;
                  const { from, to } = view.state.selection.main;
                  const text = symbol === 'Tab' ? ' '.repeat(settings.tabSize) : symbol;
                  view.dispatch({
                    changes: { from, to, insert: text },
                    selection: { anchor: from + text.length },
                  });
                  view.focus();
                }}
                className="min-w-[38px] min-h-[34px] px-2.5 rounded-lg font-mono text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800/90 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/80 active:scale-95 transition-transform whitespace-nowrap shrink-0"
              >
                {symbol}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
);
