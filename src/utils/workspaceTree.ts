import { WorkspaceNode } from '../types/editor';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function findNodeByPath(nodes: WorkspaceNode[], targetPath: string): WorkspaceNode | null {
  const normalized = targetPath.replace(/^\/+|\/+$/g, '');
  for (const node of nodes) {
    if (node.path === normalized) return node;
    if (node.children) {
      const found = findNodeByPath(node.children, normalized);
      if (found) return found;
    }
  }
  return null;
}

export function updateFileContentInTree(
  nodes: WorkspaceNode[],
  targetPath: string,
  newContent: string
): WorkspaceNode[] {
  return nodes.map((node) => {
    if (node.type === 'file' && node.path === targetPath) {
      return { ...node, content: newContent, updatedAt: Date.now() };
    }
    if (node.children) {
      return {
        ...node,
        children: updateFileContentInTree(node.children, targetPath, newContent),
      };
    }
    return node;
  });
}

// Appends new file/folder at the BOTTOM of the list (top-to-bottom order)
export function addNodeToFolder(
  nodes: WorkspaceNode[],
  parentFolderPath: string | null,
  newNodeName: string,
  type: 'file' | 'folder',
  initialContent = ''
): { tree: WorkspaceNode[]; created: WorkspaceNode } {
  const cleanName = newNodeName.trim();
  const createdPath = parentFolderPath ? `${parentFolderPath}/${cleanName}` : cleanName;
  const created: WorkspaceNode = {
    id: makeId(),
    name: cleanName,
    path: createdPath,
    type,
    content: type === 'file' ? initialContent : undefined,
    children: type === 'folder' ? [] : undefined,
    updatedAt: Date.now(),
  };

  if (!parentFolderPath) {
    const filtered = nodes.filter((n) => n.name !== cleanName);
    return { tree: [...filtered, created], created };
  }

  const insertRecursive = (list: WorkspaceNode[]): WorkspaceNode[] =>
    list.map((node) => {
      if (node.type === 'folder' && node.path === parentFolderPath) {
        return {
          ...node,
          children: [...(node.children || []).filter((c) => c.name !== cleanName), created],
          updatedAt: Date.now(),
        };
      }
      if (node.children) {
        return { ...node, children: insertRecursive(node.children) };
      }
      return node;
    });

  return { tree: insertRecursive(nodes), created };
}

function updateDescendantPaths(
  children: WorkspaceNode[] | undefined,
  oldPrefix: string,
  newPrefix: string
): WorkspaceNode[] | undefined {
  if (!children) return undefined;
  return children.map((child) => {
    const updatedPath = child.path.startsWith(`${oldPrefix}/`)
      ? `${newPrefix}${child.path.slice(oldPrefix.length)}`
      : `${newPrefix}/${child.name}`;
    return {
      ...child,
      path: updatedPath,
      children: updateDescendantPaths(child.children, oldPrefix, newPrefix),
    };
  });
}

export function renameNodeInTree(
  nodes: WorkspaceNode[],
  targetPath: string,
  newName: string
): { tree: WorkspaceNode[]; oldPath: string; newPath: string } {
  const cleanNew = newName.trim();
  const parts = targetPath.split('/');
  parts.pop();
  const newPath = parts.length > 0 ? `${parts.join('/')}/${cleanNew}` : cleanNew;

  const renameRecursive = (list: WorkspaceNode[]): WorkspaceNode[] =>
    list.map((node) => {
      if (node.path === targetPath) {
        return {
          ...node,
          name: cleanNew,
          path: newPath,
          updatedAt: Date.now(),
          children: updateDescendantPaths(node.children, targetPath, newPath),
        };
      }
      if (node.children) {
        return { ...node, children: renameRecursive(node.children) };
      }
      return node;
    });

  return { tree: renameRecursive(nodes), oldPath: targetPath, newPath };
}

function cloneNodeDeep(node: WorkspaceNode, newName: string, newPath: string): WorkspaceNode {
  return {
    ...node,
    id: makeId(),
    name: newName,
    path: newPath,
    updatedAt: Date.now(),
    children: node.children
      ? node.children.map((child) =>
          cloneNodeDeep(child, child.name, `${newPath}/${child.name}`)
        )
      : undefined,
  };
}

export function duplicateNodeInTree(
  nodes: WorkspaceNode[],
  targetPath: string
): { tree: WorkspaceNode[]; duplicated: WorkspaceNode | null } {
  let duplicated: WorkspaceNode | null = null;

  const dupRecursive = (list: WorkspaceNode[]): WorkspaceNode[] => {
    const out: WorkspaceNode[] = [];
    for (const node of list) {
      out.push(
        node.children ? { ...node, children: dupRecursive(node.children) } : node
      );
      if (node.path === targetPath) {
        const dotIdx = node.name.lastIndexOf('.');
        const base =
          node.type === 'file' && dotIdx > 0 ? node.name.slice(0, dotIdx) : node.name;
        const ext = node.type === 'file' && dotIdx > 0 ? node.name.slice(dotIdx) : '';
        let copyName = `${base}-copy${ext}`;
        let counter = 2;
        while (list.some((sibling) => sibling.name === copyName)) {
          copyName = `${base}-copy-${counter}${ext}`;
          counter += 1;
        }
        const parentPrefix = targetPath.includes('/')
          ? targetPath.slice(0, targetPath.lastIndexOf('/'))
          : '';
        const copyPath = parentPrefix ? `${parentPrefix}/${copyName}` : copyName;
        duplicated = cloneNodeDeep(node, copyName, copyPath);
        out.push(duplicated);
      }
    }
    return out;
  };

  return { tree: dupRecursive(nodes), duplicated };
}

export function deleteNodeFromTree(nodes: WorkspaceNode[], targetPath: string): WorkspaceNode[] {
  return nodes
    .filter((node) => node.path !== targetPath)
    .map((node) =>
      node.children
        ? { ...node, children: deleteNodeFromTree(node.children, targetPath) }
        : node
    );
}

export function flattenFiles(nodes: WorkspaceNode[]): WorkspaceNode[] {
  const out: WorkspaceNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') out.push(node);
    if (node.children) out.push(...flattenFiles(node.children));
  }
  return out;
}

export function filterWorkspaceNodes(nodes: WorkspaceNode[], query: string): WorkspaceNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const result: WorkspaceNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      if (node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q)) {
        result.push(node);
      }
    } else {
      const filteredChildren = filterWorkspaceNodes(node.children || [], q);
      if (node.name.toLowerCase().includes(q) || filteredChildren.length > 0) {
        result.push({ ...node, children: filteredChildren });
      }
    }
  }
  return result;
}
