import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  EditorSettings,
  EditorTab,
  PermissionState,
  ProjectWorkspace,
  RecentFileItem,
  WorkspaceNode,
} from '../types/editor';

const SETTINGS_KEY = 'yosuke_editor_settings_v2';
const RECENTS_KEY = 'yosuke_editor_recents_v2';
const TABS_KEY = 'yosuke_editor_tabs_v2';
const ACTIVE_PROJECT_KEY = 'yosuke_active_project_v2';
const DB_NAME = 'yosuke_workspace_db';
const DB_VERSION = 2;
const STORE_NAME = 'workspace';

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'light',
  fontSize: 14,
  tabSize: 2,
  wordWrap: true,
  lineNumbers: true,
  autoComplete: true,
  showAccessoryBar: true,
};

export function createStarterProject(): ProjectWorkspace {
  const now = Date.now();
  const nodes: WorkspaceNode[] = [
    {
      id: 'starter-src',
      name: 'src',
      path: 'src',
      type: 'folder',
      updatedAt: now,
      children: [
        {
          id: 'starter-app-js',
          name: 'app.js',
          path: 'src/app.js',
          type: 'file',
          updatedAt: now,
          content: `// Yosuke 陽介 — Mobile Code Editor\nfunction greet(name) {\n  return \`Hello, \${name}!\`;\n}\n\nconsole.log(greet('Yosuke 陽介'));\n`,
        },
        {
          id: 'starter-style-css',
          name: 'style.css',
          path: 'src/style.css',
          type: 'file',
          updatedAt: now,
          content: `:root {\n  --accent: #1a73e8;\n}\n\nbody {\n  font-family: 'Inter', 'Roboto', sans-serif;\n  margin: 0;\n  padding: 24px;\n}\n`,
        },
      ],
    },
    {
      id: 'starter-index-html',
      name: 'index.html',
      path: 'index.html',
      type: 'file',
      updatedAt: now,
      content: `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <title>Yosuke 陽介</title>\n    <link rel="stylesheet" href="src/style.css" />\n  </head>\n  <body>\n    <h1>Welcome to Yosuke 陽介</h1>\n    <script src="src/app.js"></script>\n  </body>\n</html>\n`,
    },
    {
      id: 'starter-metadata-json',
      name: 'metadata.json',
      path: 'metadata.json',
      type: 'file',
      updatedAt: now,
      content: `{\n  "name": "Yosuke 陽介",\n  "packageId": "com.yosuke.editor",\n  "version": "1.0.2",\n  "offlineReady": true\n}\n`,
    },
  ];

  return {
    id: 'project-starter',
    name: 'yosuke-starter',
    nodes,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: EditorSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadRecentFiles(): RecentFileItem[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentFiles(items: RecentFileItem[]): void {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // ignore
  }
}

export function loadSavedTabs(): { tabs: EditorTab[]; activeTabId: string | null } {
  try {
    const raw = localStorage.getItem(TABS_KEY);
    if (!raw) return { tabs: [], activeTabId: null };
    const parsed = JSON.parse(raw);
    return {
      tabs: Array.isArray(parsed.tabs) ? parsed.tabs : [],
      activeTabId: parsed.activeTabId || null,
    };
  } catch {
    return { tabs: [], activeTabId: null };
  }
}

export function saveTabsState(tabs: EditorTab[], activeTabId: string | null): void {
  try {
    localStorage.setItem(TABS_KEY, JSON.stringify({ tabs, activeTabId }));
  } catch {
    // ignore
  }
}

export function loadActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(projectId: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
  } catch {
    // ignore
  }
}

function openWorkspaceDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadProjects(): Promise<ProjectWorkspace[]> {
  try {
    const db = await openWorkspaceDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('projects');
      req.onsuccess = () => {
        if (Array.isArray(req.result) && req.result.length > 0) {
          resolve(req.result);
          return;
        }
        // Migrate legacy v1 tree if present
        const legacyReq = store.get('tree');
        legacyReq.onsuccess = () => {
          if (Array.isArray(legacyReq.result) && legacyReq.result.length > 0) {
            resolve([
              {
                id: 'project-migrated',
                name: 'workspace',
                nodes: legacyReq.result,
                createdAt: Date.now(),
                updatedAt: Date.now(),
              },
            ]);
          } else {
            resolve([createStarterProject()]);
          }
        };
        legacyReq.onerror = () => resolve([createStarterProject()]);
      };
      req.onerror = () => resolve([createStarterProject()]);
    });
  } catch {
    return [createStarterProject()];
  }
}

export async function saveProjects(projects: ProjectWorkspace[]): Promise<void> {
  try {
    const db = await openWorkspaceDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(projects, 'projects');
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
}

// Android 10-14 Storage Permissions via Capacitor Filesystem
export async function checkAndroidStoragePermission(): Promise<PermissionState> {
  if (!Capacitor.isNativePlatform()) {
    return 'web';
  }
  try {
    const status = await Filesystem.checkPermissions();
    if (status.publicStorage === 'granted') return 'granted';
    if (status.publicStorage === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function requestAndroidStoragePermission(): Promise<PermissionState> {
  if (!Capacitor.isNativePlatform()) {
    return 'web';
  }
  try {
    const status = await Filesystem.requestPermissions();
    if (status.publicStorage === 'granted') return 'granted';
    if (status.publicStorage === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'denied';
  }
}

export async function saveFileToDevice(
  filename: string,
  content: string,
  nativeUri?: string
): Promise<{ ok: boolean; uri?: string; message: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await checkAndroidStoragePermission();
      if (perm !== 'granted') {
        await requestAndroidStoragePermission();
      }
      const targetPath = nativeUri || `Yosuke/${filename}`;
      const result = await Filesystem.writeFile({
        path: targetPath,
        data: content,
        directory: nativeUri ? undefined : Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return {
        ok: true,
        uri: result.uri,
        message: `Saved to Documents/${targetPath}`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to save on Android storage',
      };
    }
  }

  return {
    ok: true,
    message: `Saved "${filename}"`,
  };
}

export function triggerBrowserDownload(filename: string, data: BlobPart, mimeType = 'text/plain'): void {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareOrExportFile(
  filename: string,
  data: string | Uint8Array,
  mimeType: string
): Promise<{ ok: boolean; message: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const base64Data =
        typeof data === 'string'
          ? btoa(unescape(encodeURIComponent(data)))
          : uint8ToBase64(data);

      const writeRes = await Filesystem.writeFile({
        path: `exports/${filename}`,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      await Share.share({
        title: filename,
        text: `Shared from Yosuke 陽介`,
        url: writeRes.uri,
        dialogTitle: `Export ${filename}`,
      });

      return { ok: true, message: `Shared ${filename}` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Export failed on Android',
      };
    }
  }

  const blobPart: BlobPart = typeof data === 'string' ? data : new Uint8Array(data);
  triggerBrowserDownload(filename, blobPart, mimeType);
  return { ok: true, message: `Downloaded ${filename}` };
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
