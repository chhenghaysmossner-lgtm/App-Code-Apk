export type EditorThemeId = 'light' | 'dark' | 'tokyo-night';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

export interface EditorSettings {
  theme: EditorThemeId;
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  lineNumbers: boolean;
  autoComplete: boolean;
  showAccessoryBar: boolean;
}

export interface EditorTab {
  id: string;
  projectId: string;
  name: string;
  path: string;
  content: string;
  savedContent: string;
  languageId: string;
  /** When true, the language follows the file name / code content automatically. */
  autoLanguage?: boolean;
  isDirty: boolean;
  source: 'memory' | 'workspace' | 'device' | 'zip';
  nativeUri?: string;
  createdAt: number;
}

export interface WorkspaceNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  content?: string;
  isBinary?: boolean;
  /** data: URL for small binary assets (images, fonts, audio) so Run can show them. */
  dataUrl?: string;
  children?: WorkspaceNode[];
  updatedAt: number;
}

export interface ProjectWorkspace {
  id: string;
  name: string;
  nodes: WorkspaceNode[];
  createdAt: number;
  updatedAt: number;
}

export interface RecentFileItem {
  id: string;
  projectId?: string;
  name: string;
  path: string;
  languageId: string;
  lastOpenedAt: number;
  preview?: string;
  source: 'memory' | 'workspace' | 'device' | 'zip';
  nativeUri?: string;
}

export interface TerminalLine {
  id: string;
  kind: 'input' | 'output' | 'error' | 'info';
  text: string;
}

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

export type PermissionState = 'granted' | 'prompt' | 'denied' | 'web';
