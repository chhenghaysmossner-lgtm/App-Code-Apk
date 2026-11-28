import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Copy,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EditorTab, ProjectWorkspace, WorkspaceNode } from '../types/editor';
import { filterWorkspaceNodes } from '../utils/workspaceTree';
import { FileTypeIcon } from './FileTypeIcon';

interface LeftSidePanelProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  projects: ProjectWorkspace[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
  onDeleteProject: (projectId: string) => void;
  onImportZip: () => void;
  openTabs: EditorTab[];
  activeTabId: string | null;
  onOpenFileNode: (node: WorkspaceNode) => void;
  onNewFile: (parentPath: string | null) => void;
  onNewFolder: (parentPath: string | null) => void;
  onRenameNode: (node: WorkspaceNode) => void;
  onDuplicateNode: (node: WorkspaceNode) => void;
  onDeleteNode: (node: WorkspaceNode) => void;
  onDownloadNode: (node: WorkspaceNode) => void;
  onCompressNodeToZip: (node: WorkspaceNode) => void;
  onRunFolder: (node: WorkspaceNode) => void;
}

export function LeftSidePanel({
  isOpen,
  onCloseMobile,
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  onImportZip,
  openTabs,
  activeTabId,
  onOpenFileNode,
  onNewFile,
  onNewFolder,
  onRenameNode,
  onDuplicateNode,
  onDeleteNode,
  onDownloadNode,
  onCompressNodeToZip,
  onRunFolder,
}: LeftSidePanelProps) {
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const [expandedPaths, setExpandedPaths] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuNodeId, setMenuNodeId] = useState<string | null>(null);

  // Expand top-level folders initially when switching projects
  useEffect(() => {
    if (!activeProject) return;
    setExpandedPaths((prev) => {
      const next = { ...prev };
      for (const node of activeProject.nodes) {
        if (node.type === 'folder' && next[node.path] === undefined) {
          next[node.path] = true;
        }
      }
      return next;
    });
  }, [activeProject]);

  const displayedNodes = useMemo(() => {
    if (!activeProject) return [];
    return filterWorkspaceNodes(activeProject.nodes, searchQuery);
  }, [activeProject, searchQuery]);

  const activeTab = useMemo(
    () => openTabs.find((t) => t.id === activeTabId) || null,
    [openTabs, activeTabId]
  );

  const toggleFolder = (path: string) => {
    setExpandedPaths((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const collapseAll = () => {
    setExpandedPaths({});
  };

  const renderTree = (nodes: WorkspaceNode[], depth = 0) => {
    return nodes.map((node) => {
      const isFolder = node.type === 'folder';
      const isExpanded = searchQuery.trim() ? true : !!expandedPaths[node.path];
      const isActiveFile =
        !isFolder &&
        activeTab &&
        activeTab.projectId === activeProjectId &&
        activeTab.path === node.path;
      const isOpenedInMemory =
        !isFolder &&
        openTabs.some(
          (t) => t.projectId === activeProjectId && t.path === node.path
        );
      const isMenuOpen = menuNodeId === node.id;

      return (
        <div key={node.id} className="relative">
          <div
            className={`group flex items-center justify-between min-h-[40px] pr-1 rounded-xl transition-colors ${
              isActiveFile
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 font-medium'
                : isOpenedInMemory
                ? 'bg-slate-100/80 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <button
              type="button"
              onClick={() => {
                if (isFolder) toggleFolder(node.path);
                else onOpenFileNode(node);
              }}
              className="flex-1 min-w-0 flex items-center gap-2 py-2 text-left text-[13px]"
            >
              {isFolder ? (
                <>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  {isExpanded ? (
                    <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  ) : (
                    <Folder className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  )}
                </>
              ) : (
                <FileTypeIcon filename={node.name} />
              )}
              <span className="truncate flex-1">{node.name}</span>
              {isOpenedInMemory && !isActiveFile && (
                <span
                  className="text-[10px] font-medium text-blue-600 dark:text-blue-400 shrink-0 pr-1"
                  title="Open file"
                >
                  Open
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={`Actions for ${node.name}`}
              title="More actions"
              onClick={(e) => {
                e.stopPropagation();
                setMenuNodeId(isMenuOpen ? null : node.id);
              }}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 shrink-0"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

          {isMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuNodeId(null)}
              />
              <div className="absolute right-2 top-9 z-50 w-48 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                {isFolder && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuNodeId(null);
                        onRunFolder(node);
                      }}
                      className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 fill-current" />
                      <span>Run folder</span>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuNodeId(null);
                        setExpandedPaths((prev) => ({ ...prev, [node.path]: true }));
                        onNewFile(node.path);
                      }}
                      className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <FilePlus2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>New file inside</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuNodeId(null);
                        setExpandedPaths((prev) => ({ ...prev, [node.path]: true }));
                        onNewFolder(node.path);
                      }}
                      className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>New folder inside</span>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuNodeId(null);
                    onRenameNode(node);
                  }}
                  className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-500" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNodeId(null);
                    onDuplicateNode(node);
                  }}
                  className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Duplicate</span>
                </button>
                {!isFolder && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuNodeId(null);
                      onDownloadNode(node);
                    }}
                    className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Download</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuNodeId(null);
                    onCompressNodeToZip(node);
                  }}
                  className="w-full min-h-[38px] px-3 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Archive className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Compress to .zip</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuNodeId(null);
                    onDeleteNode(node);
                  }}
                  className="w-full min-h-[38px] px-3 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-left"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </>
          )}

          {isFolder && isExpanded && node.children && node.children.length > 0 && (
            <div>{renderTree(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] md:hidden"
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        aria-label="File Explorer"
        className="fixed md:static inset-y-0 left-0 z-40 w-[84vw] max-w-[320px] md:w-[296px] shrink-0 flex flex-col bg-slate-50/95 dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 pt-safe pb-safe shadow-2xl md:shadow-none"
      >
        {/* Top Project Switcher + Import .zip */}
        <div className="px-3 pt-3 pb-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <select
                aria-label="Select project"
                value={activeProject?.id || ''}
                onChange={(e) => onSelectProject(e.target.value)}
                className="w-full h-10 pl-3 pr-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 truncate"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="button"
              onClick={() => activeProject && onDeleteProject(activeProject.id)}
              title="Delete this project"
              aria-label="Delete project"
              className="h-10 w-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onImportZip}
              title="Import .zip archive as project"
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Import .zip</span>
            </button>
          </div>
        </div>

        {/* Explorer Header */}
        <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-1">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-tight">
            Explorer
          </span>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onNewFile(null)}
              title="New file"
              aria-label="New file"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNewFolder(null)}
              title="New folder"
              aria-label="New folder"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNewProject}
              title="Create new project"
              className="h-[30px] px-2 rounded-lg text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap shrink-0"
            >
              + Project
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              title="Search files"
              aria-label="Search files"
              className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg transition-colors ${
                searchOpen
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={collapseAll}
              title="Collapse all folders"
              aria-label="Collapse all folders"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Explorer Filter */}
        {searchOpen && (
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files..."
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* File & Folder Tree */}
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {displayedNodes.length === 0 ? (
            <div className="px-3 py-6 text-xs text-slate-500 dark:text-slate-400 text-center space-y-2">
              <p>{searchQuery ? 'No matching files found.' : 'This project has no files yet.'}</p>
              {!searchQuery && (
                <button
                  type="button"
                  onClick={() => onNewFile(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New File</span>
                </button>
              )}
            </div>
          ) : (
            renderTree(displayedNodes)
          )}
        </div>
      </aside>
    </>
  );
}
