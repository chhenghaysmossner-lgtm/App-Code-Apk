import JSZip from 'jszip';
import { WorkspaceNode } from '../types/editor';

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'woff', 'woff2', 'ttf', 'otf',
  'mp3', 'mp4', 'wav', 'ogg', 'pdf', 'zip', 'tar', 'gz', 'apk', 'jar', 'class', 'so', 'exe',
]);

function isProbablyBinary(filename: string): boolean {
  const dot = filename.lastIndexOf('.');
  if (dot === -1) return false;
  return BINARY_EXTENSIONS.has(filename.slice(dot + 1).toLowerCase());
}

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  ico: 'image/x-icon', bmp: 'image/bmp', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
  otf: 'font/otf', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4',
};
const MAX_DATA_URL_CHARS = 4_000_000;

function mimeFor(filename: string): string | null {
  const dot = filename.lastIndexOf('.');
  return dot === -1 ? null : MIME_BY_EXT[filename.slice(dot + 1).toLowerCase()] || null;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function extractZipToWorkspace(
  buffer: ArrayBuffer,
  zipFilename: string
): Promise<{ rootNode: WorkspaceNode; fileCount: number }> {
  const zip = await JSZip.loadAsync(buffer);
  const rootName = zipFilename.replace(/\.zip$/i, '') || 'archive';
  const rootNode: WorkspaceNode = {
    id: makeId(),
    name: rootName,
    path: rootName,
    type: 'folder',
    children: [],
    updatedAt: Date.now(),
  };

  let fileCount = 0;

  const ensureFolder = (segments: string[]): WorkspaceNode => {
    let current = rootNode;
    let currentPath = rootName;
    for (const seg of segments) {
      if (!seg) continue;
      currentPath = `${currentPath}/${seg}`;
      if (!current.children) current.children = [];
      let child = current.children.find((c) => c.type === 'folder' && c.name === seg);
      if (!child) {
        child = {
          id: makeId(),
          name: seg,
          path: currentPath,
          type: 'folder',
          children: [],
          updatedAt: Date.now(),
        };
        current.children.push(child);
      }
      current = child;
    }
    return current;
  };

  const entries = Object.values(zip.files).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const cleanPath = entry.name.replace(/^\/+|\/+$/g, '');
    if (!cleanPath || cleanPath.startsWith('__MACOSX')) continue;

    const parts = cleanPath.split('/').filter(Boolean);
    if (entry.dir) {
      ensureFolder(parts);
      continue;
    }

    const fileName = parts[parts.length - 1];
    const parentSegments = parts.slice(0, -1);
    const parentFolder = ensureFolder(parentSegments);
    if (!parentFolder.children) parentFolder.children = [];

    const binary = isProbablyBinary(fileName);
    let content = '';
    let dataUrl: string | undefined;
    if (binary) {
      const base64 = await entry.async('base64');
      content = `[Binary file · base64 length ${base64.length}]`;
      const mime = mimeFor(fileName);
      if (mime && base64.length <= MAX_DATA_URL_CHARS) dataUrl = `data:${mime};base64,${base64}`;
    } else {
      content = await entry.async('string');
    }

    parentFolder.children.push({
      id: makeId(),
      name: fileName,
      path: `${parentFolder.path}/${fileName}`,
      type: 'file',
      content,
      isBinary: binary,
      dataUrl,
      updatedAt: Date.now(),
    });
    fileCount += 1;
  }

  sortTree(rootNode);
  return { rootNode, fileCount };
}

export function sortTree(node: WorkspaceNode): void {
  if (!node.children) return;
  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  for (const child of node.children) {
    if (child.type === 'folder') sortTree(child);
  }
}

export async function compressNodesToZip(
  nodes: WorkspaceNode[],
  archiveRootName?: string
): Promise<Uint8Array> {
  const zip = new JSZip();

  const appendNode = (node: WorkspaceNode, prefix: string) => {
    const entryPath = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.type === 'folder') {
      const folder = zip.folder(entryPath);
      if (folder && (!node.children || node.children.length === 0)) {
        // Keep empty directories in zip
        zip.file(`${entryPath}/.gitkeep`, '');
      }
      for (const child of node.children || []) {
        appendNode(child, entryPath);
      }
    } else {
      if (node.dataUrl) {
        zip.file(entryPath, node.dataUrl.slice(node.dataUrl.indexOf(',') + 1), { base64: true });
      } else {
        zip.file(entryPath, node.content ?? '');
      }
    }
  };

  for (const node of nodes) {
    appendNode(node, archiveRootName || '');
  }

  return await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
