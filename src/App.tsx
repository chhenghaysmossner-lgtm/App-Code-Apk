import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import {
  Archive,
  Check,
  ChevronDown,
  Command,
  Download,
  FilePlus2,
  FolderOpen,
  FolderUp,
  HelpCircle,
  Home,
  Menu,
  Moon,
  MoreVertical,
  Play,
  Redo2,
  Save,
  SaveAll,
  Search,
  Settings,
  Share2,
  Sun,
  Terminal,
  Undo2,
} from 'lucide-react';
import {
  CommandItem,
  EditorSettings,
  EditorTab,
  PermissionState,
  ProjectWorkspace,
  RecentFileItem,
  SaveStatus,
  WorkspaceNode,
} from './types/editor';
import {
  checkAndroidStoragePermission,
  createStarterProject,
  loadActiveProjectId,
  loadProjects,
  loadRecentFiles,
  loadSavedTabs,
  loadSettings,
  requestAndroidStoragePermission,
  saveActiveProjectId,
  saveFileToDevice,
  saveProjects,
  saveRecentFiles,
  saveSettings,
  saveTabsState,
  shareOrExportFile,
} from './services/storage';
import { compressNodesToZip, extractZipToWorkspace } from './services/zipService';
import {
  LANGUAGES,
  detectLanguage,
  detectLanguageByFilename,
  getLanguageById,
} from './utils/languages';
import {
  RunPayload,
  buildRunPayload,
  buildSitePayload,
  describeUnsupported,
  findRunRoots,
  isRunnableLanguage,
  resolvePagePath,
} from './utils/runner';
import {
  addNodeToFolder,
  deleteNodeFromTree,
  duplicateNodeInTree,
  findNodeByPath,
  flattenFiles,
  renameNodeInTree,
  updateFileContentInTree,
} from './utils/workspaceTree';
import { CodeEditorHandle, CodeEditorPane } from './components/CodeEditorPane';
import { LeftSidePanel } from './components/LeftSidePanel';
import { FileTypeIcon } from './components/FileTypeIcon';
import { WelcomeScreen } from './components/WelcomeScreen';
import { FindReplaceBar } from './components/FindReplaceBar';
import { TerminalSheet } from './components/TerminalSheet';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { SettingsModal } from './components/SettingsModal';
import { HelpModal } from './components/HelpModal';
import { PromptModal } from './components/PromptModal';
import { RunPreviewSheet } from './components/RunPreviewSheet';
import { RunFolderPicker, RunOption } from './components/RunFolderPicker';

type PromptState =
  | { kind: 'new-file'; parentPath: string | null }
  | { kind: 'new-folder'; parentPath: string | null }
  | { kind: 'new-project' }
  | { kind: 'rename-node'; node: WorkspaceNode }
  | { kind: 'save-as'; tabId: string }
  | null;

export default function App() {
  const [settings, setSettings] = useState<EditorSettings>(() => loadSettings());
  const [projects, setProjects] = useState<ProjectWorkspace[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => loadActiveProjectId() || '');
  const [tabs, setTabs] = useState<EditorTab[]>(() => loadSavedTabs().tabs);
  const [activeTabId, setActiveTabId] = useState<string | null>(() => loadSavedTabs().activeTabId);
  const [recentFiles, setRecentFiles] = useState<RecentFileItem[]>(() => loadRecentFiles());
  const [permissionState, setPermissionState] = useState<PermissionState>('web');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [isFindOpen, setIsFindOpen] = useState(false);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [promptState, setPromptState] = useState<PromptState>(null);
  const [runPayload, setRunPayload] = useState<RunPayload | null>(null);
  const [runId, setRunId] = useState(0);
  const [runOptions, setRunOptions] = useState<RunOption[] | null>(null);
  const [runHistoryLen, setRunHistoryLen] = useState(0);

  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const runPayloadOpenRef = useRef(false);
  const runHistoryRef = useRef<string[]>([]);
  const lastRunRef = useRef<{ kind: 'file' } | { kind: 'site' }>({ kind: 'file' });
  const autoSaveTimerRef = useRef<number | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || null,
    [tabs, activeTabId]
  );

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  }, []);

  useEffect(() => {
    runPayloadOpenRef.current = runPayload !== null;
  }, [runPayload]);

  // Auto language: follow file name, then the code itself (v1.0.1)
  useEffect(() => {
    const t = activeTab;
    if (!t || !t.autoLanguage) return;
    const handle = window.setTimeout(() => {
      const lang = detectLanguage(t.name, t.content);
      if (lang.id !== t.languageId) {
        setTabs((prev) => prev.map((x) => (x.id === t.id ? { ...x, languageId: lang.id } : x)));
      }
    }, 600);
    return () => window.clearTimeout(handle);
  }, [activeTab?.id, activeTab?.content, activeTab?.name, activeTab?.autoLanguage, activeTab?.languageId]);

  // Initialize projects from IndexedDB and open first file automatically if none active
  useEffect(() => {
    let mounted = true;
    loadProjects().then((loaded) => {
      if (!mounted) return;
      setProjects(loaded);
      const savedProjId = loadActiveProjectId();
      const targetProj = loaded.find((p) => p.id === savedProjId) || loaded[0];
      if (targetProj) {
        setActiveProjectId(targetProj.id);
        saveActiveProjectId(targetProj.id);

        const existingSaved = loadSavedTabs();
        if (existingSaved.tabs.length === 0) {
          const files = flattenFiles(targetProj.nodes);
          const starterFile =
            files.find((f) => f.name === 'metadata.json') ||
            files.find((f) => f.name === 'index.html') ||
            files[0];
          if (starterFile) {
            const lang = detectLanguageByFilename(starterFile.name);
            const initialTab: EditorTab = {
              id: `tab-init-${Date.now().toString(36)}`,
              projectId: targetProj.id,
              name: starterFile.name,
              path: starterFile.path,
              content: starterFile.content ?? '',
              savedContent: starterFile.content ?? '',
              languageId: lang.id,
              isDirty: false,
              source: 'workspace',
              createdAt: Date.now(),
            };
            setTabs([initialTab]);
            setActiveTabId(initialTab.id);
          }
        }
      }
    });

    checkAndroidStoragePermission().then(setPermissionState);

    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide().catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, []);

  // Sync theme with Tailwind .dark class and Android StatusBar
  useEffect(() => {
    const isLight = settings.theme === 'light';
    const root = document.documentElement;
    if (isLight) root.classList.remove('dark');
    else root.classList.add('dark');
    saveSettings(settings);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isLight ? '#FFFFFF' : '#0B1120');
    }

    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({
        color: isLight ? '#FFFFFF' : '#0B1120',
      }).catch(() => {});
    }
  }, [settings]);

  // Persist tabs, activeProjectId, recents, and projects
  useEffect(() => {
    saveTabsState(tabs, activeTabId);
  }, [tabs, activeTabId]);

  useEffect(() => {
    if (activeProjectId) saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    saveRecentFiles(recentFiles);
  }, [recentFiles]);

  useEffect(() => {
    if (projects.length > 0) {
      saveProjects(projects);
    }
  }, [projects]);

  // Hardware back button support on Android
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', () => {
      if (runPayloadOpenRef.current) setRunPayload(null);
      else if (isPaletteOpen) setIsPaletteOpen(false);
      else if (isSettingsOpen) setIsSettingsOpen(false);
      else if (isHelpOpen) setIsHelpOpen(false);
      else if (promptState) setPromptState(null);
      else if (isFindOpen) setIsFindOpen(false);
      else if (isTerminalOpen) setIsTerminalOpen(false);
      else if (isDrawerOpen && window.innerWidth < 768) setIsDrawerOpen(false);
      else if (showWelcome) setShowWelcome(false);
      else CapApp.exitApp();
    }).then((h) => {
      listenerHandle = h;
    });
    return () => {
      listenerHandle?.remove();
    };
  }, [
    isPaletteOpen,
    isSettingsOpen,
    isHelpOpen,
    promptState,
    isFindOpen,
    isTerminalOpen,
    isDrawerOpen,
    showWelcome,
  ]);

  const recordRecent = useCallback((tab: EditorTab) => {
    setRecentFiles((prev) => {
      const next: RecentFileItem[] = [
        {
          id: tab.id,
          projectId: tab.projectId,
          name: tab.name,
          path: tab.path,
          languageId: tab.languageId,
          lastOpenedAt: Date.now(),
          preview: tab.content.slice(0, 120),
          source: tab.source,
          nativeUri: tab.nativeUri,
        },
        ...prev.filter((r) => !(r.path === tab.path && r.projectId === tab.projectId)),
      ];
      return next.slice(0, 15);
    });
  }, []);

  const openOrFocusTab = useCallback(
    (
      incoming: Omit<EditorTab, 'id' | 'createdAt' | 'isDirty' | 'savedContent'> & {
        id?: string;
      }
    ) => {
      let openedTab: EditorTab | null = null;
      setTabs((prev) => {
        const existing = prev.find(
          (t) => t.projectId === incoming.projectId && t.path === incoming.path
        );
        if (existing) {
          openedTab = existing;
          return prev;
        }
        const created: EditorTab = {
          id:
            incoming.id ||
            `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          projectId: incoming.projectId,
          name: incoming.name,
          path: incoming.path,
          content: incoming.content,
          savedContent: incoming.content,
          languageId: incoming.languageId,
          isDirty: false,
          source: incoming.source,
          nativeUri: incoming.nativeUri,
          createdAt: Date.now(),
        };
        openedTab = created;
        return [...prev, created];
      });

      window.setTimeout(() => {
        if (openedTab) {
          setActiveTabId(openedTab.id);
          setShowWelcome(false);
          setSaveStatus('saved');
          recordRecent(openedTab);
          if (window.innerWidth < 768) {
            setIsDrawerOpen(false);
          }
        }
      }, 0);
    },
    [recordRecent]
  );

  // Update active project's tree helper
  const updateActiveProjectNodes = useCallback(
    (updater: (nodes: WorkspaceNode[]) => WorkspaceNode[]) => {
      if (!activeProject) return;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, nodes: updater(p.nodes), updatedAt: Date.now() }
            : p
        )
      );
    },
    [activeProject]
  );

  // Auto-save to localStorage & IndexedDB project tree while typing
  const handleTabContentChange = useCallback(
    (tabId: string, newContent: string) => {
      setSaveStatus('saving');
      let changedTab: EditorTab | null = null;

      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab;
          changedTab = {
            ...tab,
            content: newContent,
            isDirty: newContent !== tab.savedContent,
          };
          return changedTab;
        })
      );

      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = window.setTimeout(() => {
        if (changedTab) {
          const target = changedTab;
          setProjects((prev) =>
            prev.map((p) =>
              p.id === target.projectId
                ? {
                    ...p,
                    nodes: updateFileContentInTree(p.nodes, target.path, newContent),
                    updatedAt: Date.now(),
                  }
                : p
            )
          );
          setTabs((prev) =>
            prev.map((t) =>
              t.id === target.id
                ? { ...t, savedContent: newContent, isDirty: false }
                : t
            )
          );
        }
        setSaveStatus('saved');
      }, 550);
    },
    []
  );

  const handleSaveTab = useCallback(
    async (tabToSave?: EditorTab) => {
      const target = tabToSave || activeTab;
      if (!target) return;

      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
      setSaveStatus('saving');

      setProjects((prev) =>
        prev.map((p) =>
          p.id === target.projectId
            ? {
                ...p,
                nodes: updateFileContentInTree(p.nodes, target.path, target.content),
                updatedAt: Date.now(),
              }
            : p
        )
      );

      const res = await saveFileToDevice(target.name, target.content, target.nativeUri);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === target.id
            ? {
                ...t,
                savedContent: t.content,
                isDirty: false,
                nativeUri: res.uri || t.nativeUri,
              }
            : t
        )
      );
      setSaveStatus('saved');
      recordRecent(target);
      notify(res.message);
    },
    [activeTab, notify, recordRecent]
  );

  const handleSaveAsConfirm = useCallback(
    async (newFilename: string) => {
      if (!promptState || promptState.kind !== 'save-as' || !activeProject) return;
      const target = tabs.find((t) => t.id === promptState.tabId);
      setPromptState(null);
      if (!target) return;

      const lang = detectLanguageByFilename(newFilename);
      const res = await saveFileToDevice(newFilename, target.content);

      updateActiveProjectNodes((nodes) => {
        const existing = findNodeByPath(nodes, newFilename);
        if (existing) {
          return updateFileContentInTree(nodes, newFilename, target.content);
        }
        return addNodeToFolder(nodes, null, newFilename, 'file', target.content).tree;
      });

      const updatedTab: EditorTab = {
        ...target,
        projectId: activeProject.id,
        name: newFilename,
        path: newFilename,
        languageId: lang.id,
        savedContent: target.content,
        isDirty: false,
        source: 'workspace',
        nativeUri: res.uri || target.nativeUri,
      };

      setTabs((prev) => prev.map((t) => (t.id === target.id ? updatedTab : t)));
      setSaveStatus('saved');
      recordRecent(updatedTab);
      notify(`Saved as ${newFilename}`);
    },
    [activeProject, notify, promptState, recordRecent, tabs, updateActiveProjectNodes]
  );

  const handleCreateQuickUntitled = useCallback(() => {
    if (!activeProject) return;
    let index = flattenFiles(activeProject.nodes).length + 1;
    let candidate = `untitled-${index}.txt`;
    while (findNodeByPath(activeProject.nodes, candidate)) {
      index += 1;
      candidate = `untitled-${index}.txt`;
    }
    const { tree, created } = addNodeToFolder(activeProject.nodes, null, candidate, 'file', '');
    updateActiveProjectNodes(() => tree);
    const lang = detectLanguageByFilename(created.name);
    openOrFocusTab({
      projectId: activeProject.id,
      name: created.name,
      path: created.path,
      content: '',
      languageId: lang.id,
      source: 'workspace',
    });
  }, [activeProject, openOrFocusTab, updateActiveProjectNodes]);

  const handlePromptConfirm = (value: string) => {
    if (!promptState) return;
    if (promptState.kind === 'save-as') {
      handleSaveAsConfirm(value);
      return;
    }

    if (promptState.kind === 'new-project') {
      const projId = `proj-${Date.now().toString(36)}`;
      const now = Date.now();
      const newProj: ProjectWorkspace = {
        id: projId,
        name: value,
        nodes: [
          {
            id: `file-${now}`,
            name: 'README.md',
            path: 'README.md',
            type: 'file',
            content: `# ${value}\n\nCreated with Yosuke 陽介\n`,
            updatedAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      setProjects((prev) => [...prev, newProj]);
      setActiveProjectId(projId);
      setPromptState(null);
      openOrFocusTab({
        projectId: projId,
        name: 'README.md',
        path: 'README.md',
        content: newProj.nodes[0].content || '',
        languageId: 'markdown',
        source: 'workspace',
      });
      notify(`Created project "${value}"`);
      return;
    }

    if (!activeProject) {
      setPromptState(null);
      return;
    }

    if (promptState.kind === 'rename-node') {
      const targetNode = promptState.node;
      const { tree, oldPath, newPath } = renameNodeInTree(
        activeProject.nodes,
        targetNode.path,
        value
      );
      updateActiveProjectNodes(() => tree);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.projectId !== activeProject.id) return t;
          if (t.path === oldPath) {
            const lang = detectLanguageByFilename(value);
            return { ...t, name: value, path: newPath, languageId: lang.id };
          }
          if (t.path.startsWith(`${oldPath}/`)) {
            return { ...t, path: `${newPath}${t.path.slice(oldPath.length)}` };
          }
          return t;
        })
      );
      setPromptState(null);
      notify(`Renamed to ${value}`);
      return;
    }

    const type = promptState.kind === 'new-file' ? 'file' : 'folder';
    const parentPath = promptState.parentPath;
    setPromptState(null);

    const { tree, created } = addNodeToFolder(activeProject.nodes, parentPath, value, type, '');
    updateActiveProjectNodes(() => tree);

    if (created.type === 'file') {
      const lang = detectLanguageByFilename(created.name);
      openOrFocusTab({
        projectId: activeProject.id,
        name: created.name,
        path: created.path,
        content: '',
        languageId: lang.id,
        source: 'workspace',
      });
    } else {
      notify(`Created folder ${created.name}`);
    }
  };

  const handleDuplicateNode = useCallback(
    (node: WorkspaceNode) => {
      if (!activeProject) return;
      const { tree, duplicated } = duplicateNodeInTree(activeProject.nodes, node.path);
      updateActiveProjectNodes(() => tree);
      if (duplicated) {
        notify(`Duplicated as ${duplicated.name}`);
        if (duplicated.type === 'file') {
          const lang = detectLanguageByFilename(duplicated.name);
          openOrFocusTab({
            projectId: activeProject.id,
            name: duplicated.name,
            path: duplicated.path,
            content: duplicated.content ?? '',
            languageId: lang.id,
            source: 'workspace',
          });
        }
      }
    },
    [activeProject, notify, openOrFocusTab, updateActiveProjectNodes]
  );

  const handleDeleteNode = useCallback(
    (node: WorkspaceNode) => {
      if (!activeProject) return;
      updateActiveProjectNodes((nodes) => deleteNodeFromTree(nodes, node.path));
      setTabs((prev) =>
        prev.filter(
          (t) =>
            !(
              t.projectId === activeProject.id &&
              (t.path === node.path || t.path.startsWith(`${node.path}/`))
            )
        )
      );
      notify(`Deleted ${node.name}`);
    },
    [activeProject, notify, updateActiveProjectNodes]
  );

  const handleDownloadNode = useCallback(
    async (node: WorkspaceNode) => {
      if (node.type !== 'file') return;
      const res = await shareOrExportFile(node.name, node.content ?? '', 'text/plain');
      notify(res.message);
    },
    [notify]
  );

  const handleCompressToZip = useCallback(
    async (targetNode?: WorkspaceNode, customFilename?: string) => {
      if (!activeProject) return;
      const nodesToPack = targetNode ? [targetNode] : activeProject.nodes;
      if (nodesToPack.length === 0) {
        notify('Project has no files to compress');
        return;
      }
      const zipName =
        customFilename ||
        `${targetNode ? targetNode.name : activeProject.name}.zip`;
      const bytes = await compressNodesToZip(nodesToPack);
      const res = await shareOrExportFile(zipName, bytes, 'application/zip');
      notify(res.message);
    },
    [activeProject, notify]
  );

  const handleShareActiveFile = useCallback(async () => {
    if (!activeTab) return;
    const res = await shareOrExportFile(activeTab.name, activeTab.content, 'text/plain');
    notify(res.message);
  }, [activeTab, notify]);

  const handleOpenFilePicker = useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      const perm = await requestAndroidStoragePermission();
      setPermissionState(perm);
    }
    fileInputRef.current?.click();
  }, []);

  const handleOpenFolderPicker = useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      const perm = await requestAndroidStoragePermission();
      setPermissionState(perm);
    }
    folderInputRef.current?.click();
  }, []);

  const handleOpenZipPicker = useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      const perm = await requestAndroidStoragePermission();
      setPermissionState(perm);
    }
    zipInputRef.current?.click();
  }, []);

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !activeProject) return;

    for (const file of Array.from(files)) {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const buf = await file.arrayBuffer();
        const { rootNode, fileCount } = await extractZipToWorkspace(buf, file.name);
        const projId = `proj-zip-${Date.now().toString(36)}`;
        const newProj: ProjectWorkspace = {
          id: projId,
          name: rootNode.name,
          nodes: rootNode.children || [rootNode],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setProjects((prev) => [...prev, newProj]);
        setActiveProjectId(projId);
        setIsDrawerOpen(true);
        const firstFile = flattenFiles(newProj.nodes)[0];
        if (firstFile) {
          openOrFocusTab({
            projectId: projId,
            name: firstFile.name,
            path: firstFile.path,
            content: firstFile.content ?? '',
            languageId: detectLanguageByFilename(firstFile.name).id,
            source: 'zip',
          });
        }
        notify(`Imported ${file.name} (${fileCount} files)`);
      } else {
        const text = await file.text();
        const { tree, created } = addNodeToFolder(
          activeProject.nodes,
          null,
          file.name,
          'file',
          text
        );
        updateActiveProjectNodes(() => tree);
        openOrFocusTab({
          projectId: activeProject.id,
          name: created.name,
          path: created.path,
          content: text,
          languageId: detectLanguageByFilename(created.name).id,
          source: 'device',
        });
      }
    }
    e.target.value = '';
  };

  const handleFolderSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const firstRel = files[0].webkitRelativePath || files[0].name;
    const rootName = firstRel.split('/')[0] || 'folder-project';
    const rootNodes: WorkspaceNode[] = [];

    const ensureFolder = (segments: string[]): WorkspaceNode[] => {
      let currentList = rootNodes;
      let curPath = '';
      for (const seg of segments) {
        if (!seg) continue;
        curPath = curPath ? `${curPath}/${seg}` : seg;
        let found = currentList.find((c) => c.type === 'folder' && c.name === seg);
        if (!found) {
          found = {
            id: `dir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: seg,
            path: curPath,
            type: 'folder',
            children: [],
            updatedAt: Date.now(),
          };
          currentList.push(found);
        }
        currentList = found.children!;
      }
      return currentList;
    };

    let count = 0;
    for (const file of Array.from(files)) {
      const rel = file.webkitRelativePath || `${rootName}/${file.name}`;
      const parts = rel.split('/').filter(Boolean);
      const fileName = parts[parts.length - 1];
      const folderParts = parts.slice(1, -1);
      const targetList = ensureFolder(folderParts);
      const parentPath = folderParts.join('/');
      const text = await file.text();
      targetList.push({
        id: `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: fileName,
        path: parentPath ? `${parentPath}/${fileName}` : fileName,
        type: 'file',
        content: text,
        updatedAt: Date.now(),
      });
      count += 1;
    }

    const projId = `proj-dir-${Date.now().toString(36)}`;
    const newProj: ProjectWorkspace = {
      id: projId,
      name: rootName,
      nodes: rootNodes,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setProjects((prev) => [...prev, newProj]);
    setActiveProjectId(projId);
    setIsDrawerOpen(true);

    const firstFile = flattenFiles(rootNodes)[0];
    if (firstFile) {
      openOrFocusTab({
        projectId: projId,
        name: firstFile.name,
        path: firstFile.path,
        content: firstFile.content ?? '',
        languageId: detectLanguageByFilename(firstFile.name).id,
        source: 'workspace',
      });
    }
    notify(`Opened folder "${rootName}" (${count} files)`);
    e.target.value = '';
  };

  const handleZipSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const { rootNode, fileCount } = await extractZipToWorkspace(buf, file.name);
      const projId = `proj-zip-${Date.now().toString(36)}`;
      const extractedNodes =
        rootNode.children && rootNode.children.length > 0 ? rootNode.children : [rootNode];
      const newProj: ProjectWorkspace = {
        id: projId,
        name: rootNode.name,
        nodes: extractedNodes,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setProjects((prev) => [...prev, newProj]);
      setActiveProjectId(projId);
      setIsDrawerOpen(true);

      const firstFile = flattenFiles(extractedNodes)[0];
      if (firstFile) {
        openOrFocusTab({
          projectId: projId,
          name: firstFile.name,
          path: firstFile.path,
          content: firstFile.content ?? '',
          languageId: detectLanguageByFilename(firstFile.name).id,
          source: 'zip',
        });
      }
      notify(`Extracted ${file.name} (${fileCount} files)`);
    } catch {
      notify(`Failed to extract ${file.name}`);
    }
    e.target.value = '';
  };

  const handleOpenWorkspaceFile = useCallback(
    (node: WorkspaceNode) => {
      if (node.type !== 'file' || !activeProject) return;
      const lang = detectLanguageByFilename(node.name);
      openOrFocusTab({
        projectId: activeProject.id,
        name: node.name,
        path: node.path,
        content: node.content ?? '',
        languageId: lang.id,
        source: 'workspace',
      });
    },
    [activeProject, openOrFocusTab]
  );

  const handleSelectProject = useCallback(
    (projectId: string) => {
      setActiveProjectId(projectId);
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return;
      const existingTab = tabs.find((t) => t.projectId === projectId);
      if (existingTab) {
        setActiveTabId(existingTab.id);
        setShowWelcome(false);
        return;
      }
      const firstFile = flattenFiles(proj.nodes)[0];
      if (firstFile) {
        openOrFocusTab({
          projectId,
          name: firstFile.name,
          path: firstFile.path,
          content: firstFile.content ?? '',
          languageId: detectLanguageByFilename(firstFile.name).id,
          source: 'workspace',
        });
      }
    },
    [openOrFocusTab, projects, tabs]
  );

  const handleOpenRecent = useCallback(
    (item: RecentFileItem) => {
      const targetProjId = item.projectId || activeProject?.id || 'project-starter';
      const proj = projects.find((p) => p.id === targetProjId);
      if (proj) {
        setActiveProjectId(proj.id);
        const wsNode = findNodeByPath(proj.nodes, item.path);
        if (wsNode && wsNode.type === 'file') {
          openOrFocusTab({
            projectId: proj.id,
            name: wsNode.name,
            path: wsNode.path,
            content: wsNode.content ?? '',
            languageId: detectLanguageByFilename(wsNode.name).id,
            source: 'workspace',
          });
          return;
        }
      }
      openOrFocusTab({
        projectId: targetProjId,
        name: item.name,
        path: item.path,
        content: item.preview || '',
        languageId: item.languageId,
        source: item.source,
        nativeUri: item.nativeUri,
      });
    },
    [activeProject, openOrFocusTab, projects]
  );

  const toggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const handleRequestStoragePermission = useCallback(async () => {
    const state = await requestAndroidStoragePermission();
    setPermissionState(state);
    notify(
      state === 'granted'
        ? 'Android storage permission granted'
        : state === 'web'
        ? 'Running in Web Workspace mode'
        : 'Storage permission denied — enable in Android Settings'
    );
  }, [notify]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPaletteOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setPromptState({ kind: 'new-file', parentPath: null });
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveTab();
      } else if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (activeTab && !showWelcome) setIsFindOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleSaveTab, showWelcome]);

  // Workspace tree with unsaved editor text overlaid, so Run always shows what is on screen.
  const getRunNodesFor = useCallback(
    (projectId: string): WorkspaceNode[] => {
      const base = projects.find((p) => p.id === projectId)?.nodes || [];
      const open = new Map<string, string>();
      for (const t of tabs) {
        if (t.projectId === projectId) open.set(t.path, t.content);
      }
      const overlay = (list: WorkspaceNode[]): WorkspaceNode[] =>
        list.map((n) => {
          if (n.type === 'folder') return { ...n, children: n.children ? overlay(n.children) : n.children };
          return open.has(n.path) && !n.isBinary ? { ...n, content: open.get(n.path) ?? n.content } : n;
        });
      return overlay(base);
    },
    [projects, tabs]
  );

  const getRunNodes = useCallback(
    (): WorkspaceNode[] => getRunNodesFor(activeTab?.projectId || activeProjectId),
    [activeProjectId, activeTab, getRunNodesFor]
  );

  const showRunPayload = useCallback((payload: RunPayload | null, resetHistory: boolean) => {
    if (!payload) return false;
    if (resetHistory) {
      runHistoryRef.current = [];
      setRunHistoryLen(0);
    }
    setRunPayload(payload);
    setRunId((n) => n + 1);
    return true;
  }, []);

  const runCurrentFile = useCallback(() => {
    if (!activeTab) return;
    const payload = buildRunPayload(
      activeTab.languageId,
      activeTab.name,
      activeTab.path,
      activeTab.content,
      getRunNodes()
    );
    if (!payload) {
      notify(describeUnsupported(activeTab.languageId));
      return;
    }
    lastRunRef.current = { kind: 'file' };
    showRunPayload(payload, true);
  }, [activeTab, getRunNodes, notify, showRunPayload]);

  const runSite = useCallback(
    (entryPath: string) => {
      const payload = buildSitePayload(entryPath, getRunNodes());
      if (!payload) {
        notify('រកមិនឃើញ index.html ទេ');
        return;
      }
      lastRunRef.current = { kind: 'site' };
      showRunPayload(payload, true);
    },
    [getRunNodes, notify, showRunPayload]
  );

  const handleRun = useCallback(() => {
    if (!activeTab) return;
    if (!isRunnableLanguage(activeTab.languageId, activeTab.name)) {
      notify(describeUnsupported(activeTab.languageId));
      return;
    }
    const isWeb = activeTab.languageId === 'html' || activeTab.languageId === 'css';
    const isScript = ['javascript', 'jsx', 'tsx', 'typescript'].includes(activeTab.languageId);
    if (!isWeb && !isScript) {
      runCurrentFile();
      return;
    }
    const roots = findRunRoots(getRunNodes());
    // JS/TS/React file: offer to run the whole folder (all files it imports) or just this file.
    if (isScript && roots.length === 0) {
      runCurrentFile();
      return;
    }
    if (roots.length >= 2 || (isScript && roots.length >= 1)) {
      const options: RunOption[] = [];
      if (activeTab.languageId === 'html' || isScript) {
        options.push({
          id: 'file',
          label: `ឯកសារនេះ · ${activeTab.name}`,
          sub: activeTab.path,
          kind: 'file',
        });
      }
      for (const r of roots) {
        options.push({ id: `site:${r.entryPath}`, label: r.label, sub: r.entryPath, kind: 'folder' });
      }
      setRunOptions(options);
      return;
    }
    if (activeTab.languageId === 'html') {
      runCurrentFile();
    } else if (roots.length === 1) {
      runSite(roots[0].entryPath);
    } else {
      notify('រកមិនឃើញ HTML សម្រាប់ CSS នេះទេ');
    }
  }, [activeTab, getRunNodes, notify, runCurrentFile, runSite]);

  // Explorer "Run folder": run the website / app that lives in that folder.
  const handleRunFolder = useCallback(
    (node: WorkspaceNode) => {
      const prefix = node.path;
      const roots = findRunRoots(getRunNodesFor(activeProjectId)).filter(
        (r) => r.folderPath === prefix || r.folderPath.startsWith(`${prefix}/`)
      );
      if (roots.length === 0) {
        notify('Folder នេះគ្មាន index.html ឬ main.jsx / index.js ទេ');
        return;
      }
      setIsDrawerOpen(false);
      if (roots.length === 1) {
        runSite(roots[0].entryPath);
        return;
      }
      setRunOptions(
        roots.map((r) => ({ id: `site:${r.entryPath}`, label: r.label, sub: r.entryPath, kind: 'folder' as const }))
      );
    },
    [activeProjectId, getRunNodesFor, notify, runSite]
  );

  const handlePickRunOption = useCallback(
    (option: RunOption) => {
      setRunOptions(null);
      if (option.id === 'file') runCurrentFile();
      else runSite(option.id.slice('site:'.length));
    },
    [runCurrentFile, runSite]
  );

  const handleRerun = useCallback(() => {
    const page = runPayload?.pagePath;
    if (lastRunRef.current.kind === 'site' && page) {
      const payload = buildSitePayload(page, getRunNodes());
      if (payload) showRunPayload(payload, false);
      return;
    }
    if (page && activeTab && page === activeTab.path) {
      runCurrentFile();
      return;
    }
    if (page) {
      const payload = buildSitePayload(page, getRunNodes());
      if (payload) showRunPayload(payload, false);
      return;
    }
    runCurrentFile();
  }, [activeTab, getRunNodes, runCurrentFile, runPayload, showRunPayload]);

  // Tapping a link inside a running website opens that page in the same run screen.
  const handleRunNavigate = useCallback(
    (href: string) => {
      const current = runPayload?.pagePath;
      if (!current) return;
      const nodes = getRunNodes();
      const target = resolvePagePath(current, href, nodes);
      if (!target) {
        notify(`រកមិនឃើញទំព័រ: ${href}`);
        return;
      }
      const payload = buildSitePayload(target, nodes);
      if (!payload) return;
      runHistoryRef.current.push(current);
      setRunHistoryLen(runHistoryRef.current.length);
      showRunPayload(payload, false);
    },
    [getRunNodes, notify, runPayload, showRunPayload]
  );

  const handleRunBack = useCallback(() => {
    const prev = runHistoryRef.current.pop();
    setRunHistoryLen(runHistoryRef.current.length);
    if (!prev) return;
    const payload = buildSitePayload(prev, getRunNodes());
    if (payload) showRunPayload(payload, false);
  }, [getRunNodes, showRunPayload]);

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      if (!window.confirm(`លុប Project "${target.name}" ទាំងអស់? (មិនអាចត្រឡប់វិញបានទេ)`)) return;

      let remaining = projects.filter((p) => p.id !== projectId);
      if (remaining.length === 0) remaining = [createStarterProject()];

      const remainingTabs = tabs.filter((t) => t.projectId !== projectId);
      setProjects(remaining);
      setTabs(remainingTabs);
      setRecentFiles((prev) => prev.filter((r) => r.projectId !== projectId));
      setRunPayload(null);

      if (activeProjectId === projectId || !remaining.some((p) => p.id === activeProjectId)) {
        const next = remaining[0];
        setActiveProjectId(next.id);
        const nextTab = remainingTabs.find((t) => t.projectId === next.id);
        if (nextTab) {
          setActiveTabId(nextTab.id);
          setShowWelcome(false);
        } else {
          const firstFile = flattenFiles(next.nodes)[0];
          if (firstFile) {
            openOrFocusTab({
              projectId: next.id,
              name: firstFile.name,
              path: firstFile.path,
              content: firstFile.content ?? '',
              languageId: detectLanguageByFilename(firstFile.name).id,
              source: 'workspace',
            });
          } else {
            setActiveTabId(null);
            setShowWelcome(true);
          }
        }
      } else if (remainingTabs.length > 0 && !remainingTabs.some((t) => t.id === activeTabId)) {
        setActiveTabId(remainingTabs[0].id);
      }
      notify(`Deleted project ${target.name}`);
    },
    [activeProjectId, activeTabId, notify, openOrFocusTab, projects, tabs]
  );

  const commands: CommandItem[] = useMemo(
    () => [
      {
        id: 'new-file',
        label: 'New File',
        category: 'Explorer',
        shortcut: 'Ctrl+N',
        run: () => setPromptState({ kind: 'new-file', parentPath: null }),
      },
      {
        id: 'new-folder',
        label: 'New Folder',
        category: 'Explorer',
        run: () => setPromptState({ kind: 'new-folder', parentPath: null }),
      },
      {
        id: 'new-project',
        label: 'New Project',
        category: 'Explorer',
        run: () => setPromptState({ kind: 'new-project' }),
      },
      { id: 'open-file', label: 'Open File from Device', category: 'File', run: handleOpenFilePicker },
      { id: 'open-folder', label: 'Open Folder as Project', category: 'Workspace', run: handleOpenFolderPicker },
      { id: 'import-zip', label: 'Import .ZIP Archive', category: 'ZIP', run: handleOpenZipPicker },
      {
        id: 'export-zip',
        label: 'Download Project as .ZIP',
        category: 'ZIP',
        run: () => handleCompressToZip(),
      },
      { id: 'save', label: 'Save Active File', category: 'File', shortcut: 'Ctrl+S', run: () => handleSaveTab() },
      {
        id: 'save-as',
        label: 'Save Active File As...',
        category: 'File',
        run: () => activeTab && setPromptState({ kind: 'save-as', tabId: activeTab.id }),
      },
      { id: 'share', label: 'Share Active File', category: 'Export', run: handleShareActiveFile },
      { id: 'undo', label: 'Undo', category: 'Edit', shortcut: 'Ctrl+Z', run: () => editorRef.current?.undo() },
      { id: 'redo', label: 'Redo', category: 'Edit', shortcut: 'Ctrl+Y', run: () => editorRef.current?.redo() },
      {
        id: 'find',
        label: 'Find & Replace',
        category: 'Edit',
        shortcut: 'Ctrl+F',
        run: () => activeTab && setIsFindOpen(true),
      },
      {
        id: 'toggle-drawer',
        label: 'Toggle Explorer Panel',
        category: 'View',
        run: () => setIsDrawerOpen((v) => !v),
      },
      {
        id: 'run-file',
        label: 'Run Current File',
        category: 'Run',
        run: handleRun,
      },
      {
        id: 'toggle-terminal',
        label: 'Toggle Terminal',
        category: 'View',
        run: () => setIsTerminalOpen((v) => !v),
      },
      { id: 'toggle-theme', label: 'Switch Light / Dark Theme', category: 'Appearance', run: toggleTheme },
      { id: 'welcome', label: 'Open Welcome Screen', category: 'View', run: () => setShowWelcome(true) },
      { id: 'settings', label: 'Open Editor Settings', category: 'Preferences', run: () => setIsSettingsOpen(true) },
      { id: 'help', label: 'Open Help', category: 'Help', run: () => setIsHelpOpen(true) },
    ],
    [
      activeTab,
      handleCompressToZip,
      handleOpenFilePicker,
      handleOpenFolderPicker,
      handleOpenZipPicker,
      handleSaveTab,
      handleShareActiveFile,
      toggleTheme,
      handleRun,
    ]
  );

  const activeLang = activeTab ? getLanguageById(activeTab.languageId) : null;

  return (
    <div className="h-full w-full flex flex-col bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 pt-safe pb-safe overflow-hidden">
      {/* Hidden native file pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFilesSelected}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={handleFolderSelected}
      />
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={handleZipSelected}
      />

      {/* TOP APPLICATION BAR (Google AI Studio Code View style) */}
      <header className="h-[54px] shrink-0 flex items-center justify-between gap-2 px-2 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] z-20">
        {/* Left: Hamburger + Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen((v) => !v)}
            aria-label="Toggle file explorer"
            title="Toggle Explorer"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowWelcome((v) => !v)}
            title="Yosuke 陽介 — Toggle Welcome Screen"
            className="flex items-center gap-2.5 min-w-0 py-1 px-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <img
              src="/assets/logo.png"
              alt="Yosuke 陽介"
              className="w-7 h-7 rounded-lg object-contain bg-[#0B1120] p-0.5 shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-white truncate">
              Yosuke 陽介
            </span>
          </button>
        </div>

        {/* Right: Save, Save As, Undo, Redo, Find/Replace, Export dropdown, Theme, More */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!showWelcome && activeTab && (
            <>
              {/* Save Status Indicator */}
              <span
                className="hidden md:inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap"
                aria-live="polite"
              >
                {saveStatus === 'saved' && (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Saved</span>
                  </>
                )}
                {saveStatus === 'saving' && <span>Saving...</span>}
                {saveStatus === 'unsaved' && <span>Unsaved</span>}
              </span>

              <button
                type="button"
                onClick={() => handleSaveTab()}
                title="Save (Ctrl+S)"
                className="h-9 px-2.5 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save</span>
              </button>

              <button
                type="button"
                onClick={() => setPromptState({ kind: 'save-as', tabId: activeTab.id })}
                title="Save As"
                className="hidden lg:flex h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <SaveAll className="w-3.5 h-3.5" />
                <span>Save As</span>
              </button>

              <button
                type="button"
                onClick={() => editorRef.current?.undo()}
                title="Undo"
                aria-label="Undo"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Undo2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => editorRef.current?.redo()}
                title="Redo"
                aria-label="Redo"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsFindOpen((v) => !v)}
                title="Find & Replace"
                aria-label="Find and Replace"
                className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl transition-colors ${
                  isFindOpen
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((v) => !v)}
              className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isExportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsExportMenuOpen(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-56 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl py-1.5 text-xs text-slate-700 dark:text-slate-200">
                  {activeTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handleShareActiveFile();
                      }}
                      className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Download file ({activeTab.name})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      handleCompressToZip();
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Archive className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Download project as .zip</span>
                  </button>
                  {activeTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handleShareActiveFile();
                      }}
                      className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Share2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Share</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={settings.theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label="Toggle Light/Dark theme"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {settings.theme === 'light' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </button>

          {/* Overflow Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMoreMenuOpen((v) => !v)}
              aria-label="More options"
              title="More options"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isMoreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsMoreMenuOpen(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-56 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl py-1.5 text-xs text-slate-700 dark:text-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setShowWelcome(true);
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Home className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Welcome Screen</span>
                  </button>
                  {activeTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setPromptState({ kind: 'save-as', tabId: activeTab.id });
                      }}
                      className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <SaveAll className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Save As...</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      handleOpenFilePicker();
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <FolderUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Open File from Device</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      handleOpenFolderPicker();
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Open Folder as Project</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setIsTerminalOpen((v) => !v);
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Terminal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setIsPaletteOpen(true);
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Command className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Command Palette</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setIsSettingsOpen(true);
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Settings className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setIsHelpOpen(true);
                    }}
                    className="w-full min-h-[42px] px-4 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Help</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* MAIN SPLIT WORKSPACE: Left Explorer + Right Editor */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <LeftSidePanel
          isOpen={isDrawerOpen}
          onCloseMobile={() => setIsDrawerOpen(false)}
          projects={projects}
          activeProjectId={activeProject?.id || ''}
          onSelectProject={handleSelectProject}
          onNewProject={() => setPromptState({ kind: 'new-project' })}
          onDeleteProject={handleDeleteProject}
          onImportZip={handleOpenZipPicker}
          openTabs={tabs}
          activeTabId={showWelcome ? null : activeTabId}
          onOpenFileNode={handleOpenWorkspaceFile}
          onNewFile={(parentPath) => setPromptState({ kind: 'new-file', parentPath })}
          onNewFolder={(parentPath) => setPromptState({ kind: 'new-folder', parentPath })}
          onRenameNode={(node) => setPromptState({ kind: 'rename-node', node })}
          onDuplicateNode={handleDuplicateNode}
          onDeleteNode={handleDeleteNode}
          onDownloadNode={handleDownloadNode}
          onCompressNodeToZip={(node) => handleCompressToZip(node)}
          onRunFolder={handleRunFolder}
        />

        {/* RIGHT PANEL (Code Editor Area) */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white dark:bg-[#0B1120]">
          {/* Small Top Sub-bar: Current file name chip + Settings gear on the right */}
          {!showWelcome && activeTab && (
            <div className="h-11 shrink-0 px-3 sm:px-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-2xs min-w-0 max-w-[260px] sm:max-w-md">
                  <FileTypeIcon filename={activeTab.name} />
                  <span className="truncate">{activeTab.path}</span>
                </div>
                <span className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving...' : 'Unsaved'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Ln {cursorPos.line}, Col {cursorPos.col}
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={handleRun}
                  title="Run ( មើលលទ្ធផល)"
                  aria-label="Run"
                  className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Run</span>
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsLangMenuOpen((v) => !v)}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {activeTab.autoLanguage ? `Auto · ${activeLang?.label || 'Plain Text'}` : activeLang?.label || 'Plain Text'}
                  </button>
                  {isLangMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsLangMenuOpen(false)}
                      />
                      <div className="absolute right-0 top-9 z-50 w-52 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl py-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            const detected = detectLanguage(activeTab.name, activeTab.content);
                            setTabs((prev) =>
                              prev.map((t) =>
                                t.id === activeTab.id
                                  ? { ...t, languageId: detected.id, autoLanguage: true }
                                  : t
                              )
                            );
                            setIsLangMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 ${
                            activeTab.autoLanguage
                              ? 'text-blue-600 dark:text-blue-400 font-semibold'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span>Auto (ស្វ័យប្រវត្តិ)</span>
                          <span className="font-mono text-[10px] text-slate-400">AUTO</span>
                        </button>
                        {LANGUAGES.map((lang) => (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => {
                              setTabs((prev) =>
                                prev.map((t) =>
                                  t.id === activeTab.id
                                    ? { ...t, languageId: lang.id, autoLanguage: false }
                                    : t
                                )
                              );
                              setIsLangMenuOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 ${
                              !activeTab.autoLanguage && activeTab.languageId === lang.id
                                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <span>{lang.label}</span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {lang.shortTag}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  title="Editor Settings (Font size, Word wrap, Theme)"
                  aria-label="Editor Settings"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {!showWelcome && activeTab && (
            <FindReplaceBar
              visible={isFindOpen}
              onClose={() => setIsFindOpen(false)}
              onQueryChange={(term, replaceWith, caseSensitive) =>
                editorRef.current?.applySearch(term, replaceWith, caseSensitive)
              }
              onFindNext={() => editorRef.current?.findNextMatch()}
              onFindPrev={() => editorRef.current?.findPrevMatch()}
              onReplaceOne={() => editorRef.current?.replaceOne()}
              onReplaceAll={() => editorRef.current?.replaceAllMatches()}
            />
          )}

          {showWelcome ? (
            <WelcomeScreen
              recentFiles={recentFiles}
              onNewFile={handleCreateQuickUntitled}
              onOpenFile={handleOpenFilePicker}
              onOpenFolder={handleOpenFolderPicker}
              onOpenZip={handleOpenZipPicker}
              onOpenTerminal={() => setIsTerminalOpen(true)}
              onOpenCommandPalette={() => setIsPaletteOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onToggleTheme={toggleTheme}
              onOpenHelp={() => setIsHelpOpen(true)}
              onOpenRecent={handleOpenRecent}
              onClearRecents={() => setRecentFiles([])}
            />
          ) : activeTab ? (
            <div className="flex-1 min-h-0 overflow-hidden">
              <CodeEditorPane
                ref={editorRef}
                tabId={activeTab.id}
                value={activeTab.content}
                languageId={activeTab.languageId}
                settings={settings}
                onChange={(val) => handleTabContentChange(activeTab.id, val)}
                onCursorChange={(line, col) => setCursorPos({ line, col })}
                onSaveRequest={() => handleSaveTab()}
                onOpenFind={() => setIsFindOpen(true)}
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <img
                src="/assets/logo.png"
                alt="Yosuke 陽介"
                className="w-14 h-14 rounded-2xl bg-[#0B1120] p-1.5 object-contain"
                referrerPolicy="no-referrer"
              />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  No file selected
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select a file in Explorer or create a new file to start coding.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPromptState({ kind: 'new-file', parentPath: null })}
                  className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>New File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Open Explorer
                </button>
              </div>
            </div>
          )}

          <TerminalSheet
            isOpen={isTerminalOpen}
            onClose={() => setIsTerminalOpen(false)}
            workspaceNodes={activeProject?.nodes || []}
            onCreateFile={(path) => {
              if (!activeProject) return;
              const parts = path.split('/').filter(Boolean);
              const name = parts.pop() || 'untitled.txt';
              const parentPath = parts.length ? parts.join('/') : null;
              const { tree } = addNodeToFolder(activeProject.nodes, parentPath, name, 'file', '');
              updateActiveProjectNodes(() => tree);
            }}
            onCreateFolder={(path) => {
              if (!activeProject) return;
              const parts = path.split('/').filter(Boolean);
              const name = parts.pop() || 'folder';
              const parentPath = parts.length ? parts.join('/') : null;
              const { tree } = addNodeToFolder(activeProject.nodes, parentPath, name, 'folder');
              updateActiveProjectNodes(() => tree);
            }}
            onDeletePath={(path) => {
              updateActiveProjectNodes((nodes) => deleteNodeFromTree(nodes, path));
            }}
            onOpenFilePath={(path) => {
              if (!activeProject) return;
              const node = findNodeByPath(activeProject.nodes, path);
              if (node && node.type === 'file') {
                handleOpenWorkspaceFile(node);
              } else {
                notify(`File not found: ${path}`);
              }
            }}
            onExportZip={(zipName) => handleCompressToZip(undefined, zipName)}
            onToggleTheme={toggleTheme}
          />
        </main>
      </div>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium shadow-lg border border-slate-700/80 whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}

      {/* Modals */}
      <CommandPaletteModal
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        commands={commands}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        permissionState={permissionState}
        onRequestStoragePermission={handleRequestStoragePermission}
      />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      <RunFolderPicker
        options={runOptions}
        onPick={handlePickRunOption}
        onClose={() => setRunOptions(null)}
      />

      <RunPreviewSheet
        payload={runPayload}
        runId={runId}
        canGoBack={runHistoryLen > 0}
        onBack={handleRunBack}
        onNavigate={handleRunNavigate}
        onRerun={handleRerun}
        onClose={() => setRunPayload(null)}
      />
      <PromptModal
        isOpen={promptState !== null}
        title={
          promptState?.kind === 'save-as'
            ? 'Save File As'
            : promptState?.kind === 'new-folder'
            ? 'New Folder'
            : promptState?.kind === 'new-project'
            ? 'New Project'
            : promptState?.kind === 'rename-node'
            ? 'Rename'
            : 'New File'
        }
        placeholder={
          promptState?.kind === 'new-folder'
            ? 'e.g. components'
            : promptState?.kind === 'new-project'
            ? 'e.g. my-android-app'
            : 'e.g. main.kt, index.html, app.py'
        }
        initialValue={
          promptState?.kind === 'save-as'
            ? tabs.find((t) => t.id === promptState.tabId)?.name || ''
            : promptState?.kind === 'rename-node'
            ? promptState.node.name
            : ''
        }
        confirmLabel={
          promptState?.kind === 'save-as'
            ? 'Save'
            : promptState?.kind === 'rename-node'
            ? 'Rename'
            : 'Create'
        }
        onCancel={() => setPromptState(null)}
        onConfirm={handlePromptConfirm}
      />
    </div>
  );
}
