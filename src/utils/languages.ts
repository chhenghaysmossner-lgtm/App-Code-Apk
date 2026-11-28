import { Extension } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import { Completion, completeFromList } from '@codemirror/autocomplete';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { php } from '@codemirror/lang-php';
import { json } from '@codemirror/lang-json';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { markdown } from '@codemirror/lang-markdown';
import { sql } from '@codemirror/lang-sql';
import { rust } from '@codemirror/lang-rust';
import { go } from '@codemirror/lang-go';
import { kotlin, csharp, dart, scala, objectiveC } from '@codemirror/legacy-modes/mode/clike';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { toml } from '@codemirror/legacy-modes/mode/toml';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { r } from '@codemirror/legacy-modes/mode/r';
import { groovy } from '@codemirror/legacy-modes/mode/groovy';
import { cmake } from '@codemirror/legacy-modes/mode/cmake';

export interface LanguageDefinition {
  id: string;
  label: string;
  shortTag: string;
  extensions: string[];
  createExtension: () => Extension;
  keywords: string[];
}

function makeCompletions(keywords: string[]): Completion[] {
  return keywords.map((kw) => ({
    label: kw,
    type: 'keyword',
  }));
}

export const LANGUAGES: LanguageDefinition[] = [
  {
    id: 'html',
    label: 'HTML',
    shortTag: 'HTML',
    extensions: ['html', 'htm', 'xhtml', 'vue', 'svelte'],
    createExtension: () => html(),
    keywords: ['<!DOCTYPE html>', '<html lang="en">', '<head>', '<body>', '<div class="">', '<section>', '<main>', '<header>', '<footer>', '<script>', '<style>', '<link rel="stylesheet" href="">', '<meta charset="UTF-8" />'],
  },
  {
    id: 'css',
    label: 'CSS',
    shortTag: 'CSS',
    extensions: ['css', 'scss', 'sass', 'less'],
    createExtension: () => css(),
    keywords: ['display', 'flex', 'grid', 'position', 'relative', 'absolute', 'justify-content', 'align-items', 'background-color', 'border-radius', 'transition', 'transform', '@media', '@keyframes', ':root'],
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    shortTag: 'JS',
    extensions: ['js', 'mjs', 'cjs'],
    createExtension: () => javascript(),
    keywords: ['const', 'let', 'var', 'function', 'async', 'await', 'return', 'import', 'export', 'default', 'try', 'catch', 'finally', 'console.log', 'document.querySelector', 'addEventListener', 'Promise', 'Array.from'],
  },
  {
    id: 'jsx',
    label: 'JavaScript JSX',
    shortTag: 'JSX',
    extensions: ['jsx'],
    createExtension: () => javascript({ jsx: true }),
    keywords: ['useState', 'useEffect', 'useRef', 'useMemo', 'useCallback', 'return', 'export default function', 'className', 'onClick', 'onChange'],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    shortTag: 'TS',
    extensions: ['ts', 'mts', 'cts'],
    createExtension: () => javascript({ typescript: true }),
    keywords: ['interface', 'type', 'enum', 'implements', 'extends', 'readonly', 'Partial', 'Record', 'Promise', 'async', 'await', 'export', 'import', 'as', 'unknown', 'never'],
  },
  {
    id: 'tsx',
    label: 'TypeScript TSX',
    shortTag: 'TSX',
    extensions: ['tsx'],
    createExtension: () => javascript({ typescript: true, jsx: true }),
    keywords: ['interface Props', 'React.FC', 'useState', 'useEffect', 'useCallback', 'export default function', 'className', 'aria-label'],
  },
  {
    id: 'python',
    label: 'Python',
    shortTag: 'PY',
    extensions: ['py', 'pyw', 'pyi'],
    createExtension: () => python(),
    keywords: ['def', 'class', 'import', 'from', 'as', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'with', 'async def', 'await', 'return', 'yield', 'lambda', 'print(', 'if __name__ == "__main__":'],
  },
  {
    id: 'java',
    label: 'Java',
    shortTag: 'JAVA',
    extensions: ['java'],
    createExtension: () => java(),
    keywords: ['public', 'private', 'protected', 'class', 'interface', 'extends', 'implements', 'static', 'void', 'final', 'return', 'new', 'import', 'package', 'System.out.println(', 'public static void main(String[] args)'],
  },
  {
    id: 'kotlin',
    label: 'Kotlin',
    shortTag: 'KT',
    extensions: ['kt', 'kts'],
    createExtension: () => StreamLanguage.define(kotlin),
    keywords: ['fun', 'val', 'var', 'class', 'data class', 'sealed class', 'object', 'companion object', 'override', 'suspend', 'when', 'if', 'else', 'for', 'return', 'import', 'package', 'println(', 'fun main()'],
  },
  {
    id: 'cpp',
    label: 'C / C++',
    shortTag: 'C++',
    extensions: ['c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'hh'],
    createExtension: () => cpp(),
    keywords: ['#include <iostream>', '#include <stdio.h>', '#define', 'int main()', 'std::cout', 'std::string', 'std::vector', 'namespace', 'template', 'struct', 'class', 'public:', 'private:', 'return 0;', 'nullptr', 'sizeof'],
  },
  {
    id: 'csharp',
    label: 'C#',
    shortTag: 'C#',
    extensions: ['cs'],
    createExtension: () => StreamLanguage.define(csharp),
    keywords: ['using System;', 'namespace', 'public class', 'static async Task', 'var', 'string', 'int', 'bool', 'void', 'return', 'Console.WriteLine(', 'get;', 'set;', 'await', 'override'],
  },
  {
    id: 'php',
    label: 'PHP',
    shortTag: 'PHP',
    extensions: ['php', 'phtml'],
    createExtension: () => php(),
    keywords: ['<?php', 'function', 'class', 'public', 'private', 'protected', 'echo', 'return', 'namespace', 'use', 'require_once', 'foreach', 'isset(', 'array(', '$_POST', '$_GET'],
  },
  {
    id: 'json',
    label: 'JSON',
    shortTag: 'JSON',
    extensions: ['json', 'jsonc', 'webmanifest'],
    createExtension: () => json(),
    keywords: ['true', 'false', 'null'],
  },
  {
    id: 'xml',
    label: 'XML / SVG',
    shortTag: 'XML',
    extensions: ['xml', 'svg', 'plist', 'xaml', 'manifest'],
    createExtension: () => xml(),
    keywords: ['<?xml version="1.0" encoding="UTF-8"?>', 'xmlns:android="http://schemas.android.com/apk/res/android"', '<resources>', '<string name="">', '<uses-permission android:name="" />'],
  },
  {
    id: 'yaml',
    label: 'YAML',
    shortTag: 'YML',
    extensions: ['yml', 'yaml'],
    createExtension: () => yaml(),
    keywords: ['name:', 'on:', 'jobs:', 'runs-on: ubuntu-latest', 'steps:', 'uses:', 'with:', 'run:', 'true', 'false'],
  },
  {
    id: 'markdown',
    label: 'Markdown',
    shortTag: 'MD',
    extensions: ['md', 'mdx', 'markdown'],
    createExtension: () => markdown(),
    keywords: ['# ', '## ', '### ', '```ts', '```bash', '- [ ] ', '**bold**', '[link](url)'],
  },
  {
    id: 'sql',
    label: 'SQL',
    shortTag: 'SQL',
    extensions: ['sql', 'sqlite', 'ddl'],
    createExtension: () => sql(),
    keywords: ['SELECT', 'FROM', 'WHERE', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'ALTER TABLE', 'JOIN', 'LEFT JOIN', 'GROUP BY', 'ORDER BY', 'LIMIT', 'PRIMARY KEY'],
  },
  {
    id: 'dart',
    label: 'Dart / Flutter',
    shortTag: 'DART',
    extensions: ['dart'],
    createExtension: () => StreamLanguage.define(dart),
    keywords: ['void main()', 'import \'package:flutter/material.dart\';', 'class', 'extends StatelessWidget', 'extends StatefulWidget', 'Widget build(BuildContext context)', 'final', 'const', 'var', 'Future', 'async', 'await', 'print('],
  },
  {
    id: 'go',
    label: 'Go',
    shortTag: 'GO',
    extensions: ['go'],
    createExtension: () => go(),
    keywords: ['package main', 'import', 'func main()', 'func', 'type', 'struct', 'interface', 'defer', 'go', 'chan', 'select', 'range', 'fmt.Println(', 'err != nil', 'return'],
  },
  {
    id: 'rust',
    label: 'Rust',
    shortTag: 'RS',
    extensions: ['rs'],
    createExtension: () => rust(),
    keywords: ['fn main()', 'let mut', 'const', 'struct', 'enum', 'impl', 'trait', 'pub fn', 'match', 'Some(', 'None', 'Ok(', 'Err(', 'println!(', 'use std::', 'async fn'],
  },
  {
    id: 'swift',
    label: 'Swift',
    shortTag: 'SWIFT',
    extensions: ['swift'],
    createExtension: () => StreamLanguage.define(swift),
    keywords: ['import Foundation', 'import SwiftUI', 'func', 'let', 'var', 'struct', 'class', 'protocol', 'enum', 'guard let', 'if let', 'return', 'print(', 'async throws'],
  },
  {
    id: 'shell',
    label: 'Shell / Bash',
    shortTag: 'SH',
    extensions: ['sh', 'bash', 'zsh', 'fish'],
    createExtension: () => StreamLanguage.define(shell),
    keywords: ['#!/usr/bin/env bash', 'echo', 'export', 'if [', 'then', 'fi', 'for', 'do', 'done', 'chmod +x', 'mkdir -p', 'grep', 'curl', 'npm run'],
  },
  {
    id: 'ruby',
    label: 'Ruby',
    shortTag: 'RB',
    extensions: ['rb', 'rake', 'gemspec'],
    createExtension: () => StreamLanguage.define(ruby),
    keywords: ['def', 'end', 'class', 'module', 'require', 'puts', 'if', 'elsif', 'else', 'each do |item|', 'attr_accessor'],
  },
  {
    id: 'lua',
    label: 'Lua',
    shortTag: 'LUA',
    extensions: ['lua'],
    createExtension: () => StreamLanguage.define(lua),
    keywords: ['local', 'function', 'end', 'if', 'then', 'elseif', 'else', 'for', 'while', 'do', 'return', 'print(', 'require('],
  },
  {
    id: 'toml',
    label: 'TOML',
    shortTag: 'TOML',
    extensions: ['toml'],
    createExtension: () => StreamLanguage.define(toml),
    keywords: ['[package]', '[dependencies]', 'name =', 'version =', 'edition = "2021"'],
  },
  {
    id: 'groovy',
    label: 'Gradle / Groovy',
    shortTag: 'GRADLE',
    extensions: ['gradle', 'groovy'],
    createExtension: () => StreamLanguage.define(groovy),
    keywords: ['plugins {', 'android {', 'dependencies {', 'implementation', 'compileSdk', 'minSdk', 'targetSdk', 'applicationId'],
  },
  {
    id: 'dockerfile',
    label: 'Dockerfile',
    shortTag: 'DOCKER',
    extensions: ['dockerfile'],
    createExtension: () => StreamLanguage.define(dockerFile),
    keywords: ['FROM', 'WORKDIR', 'COPY', 'RUN', 'ENV', 'EXPOSE', 'CMD', 'ENTRYPOINT'],
  },
  {
    id: 'powershell',
    label: 'PowerShell',
    shortTag: 'PS1',
    extensions: ['ps1', 'psm1'],
    createExtension: () => StreamLanguage.define(powerShell),
    keywords: ['Write-Host', 'Get-ChildItem', 'Set-Location', 'param(', 'function', 'if', 'foreach'],
  },
  {
    id: 'r',
    label: 'R',
    shortTag: 'R',
    extensions: ['r', 'rmd'],
    createExtension: () => StreamLanguage.define(r),
    keywords: ['function(', 'library(', 'data.frame(', 'print(', 'return(', 'TRUE', 'FALSE'],
  },
  {
    id: 'cmake',
    label: 'CMake',
    shortTag: 'CMAKE',
    extensions: ['cmake'],
    createExtension: () => StreamLanguage.define(cmake),
    keywords: ['cmake_minimum_required(', 'project(', 'add_executable(', 'target_link_libraries('],
  },
  {
    id: 'properties',
    label: 'Config / Env',
    shortTag: 'ENV',
    extensions: ['env', 'ini', 'conf', 'properties', 'gitignore', 'editorconfig'],
    createExtension: () => StreamLanguage.define(properties),
    keywords: [],
  },
  {
    id: 'plaintext',
    label: 'Plain Text',
    shortTag: 'TXT',
    extensions: ['txt', 'log', 'csv'],
    createExtension: () => [],
    keywords: [],
  },
];

export function detectLanguageByFilename(filename: string): LanguageDefinition {
  const lower = filename.trim().toLowerCase();

  if (lower === 'dockerfile' || lower.endsWith('.dockerfile')) {
    return LANGUAGES.find((l) => l.id === 'dockerfile')!;
  }
  if (lower === 'cmakelists.txt') {
    return LANGUAGES.find((l) => l.id === 'cmake')!;
  }
  if (lower === '.env' || lower.startsWith('.env.') || lower === '.gitignore' || lower === '.bashrc') {
    return LANGUAGES.find((l) => l.id === 'properties')!;
  }

  const lastDot = lower.lastIndexOf('.');
  if (lastDot !== -1 && lastDot < lower.length - 1) {
    const ext = lower.slice(lastDot + 1);
    const matched = LANGUAGES.find((lang) => lang.extensions.includes(ext));
    if (matched) return matched;
  }

  return LANGUAGES[LANGUAGES.length - 1];
}

export function getLanguageById(id: string): LanguageDefinition {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[LANGUAGES.length - 1];
}

export function getKeywordCompletionSource(languageId: string) {
  const lang = getLanguageById(languageId);
  if (!lang.keywords.length) return null;
  return completeFromList(makeCompletions(lang.keywords));
}

// ---------------------------------------------------------------------------
// Auto language detection (v1.0.1)
// ---------------------------------------------------------------------------

export const AUTO_LANGUAGE_ID = 'auto';

function byId(id: string): LanguageDefinition | null {
  return LANGUAGES.find((l) => l.id === id) || null;
}

/** Guess the language from the code itself. Returns null when nothing matches. */
export function detectLanguageByContent(content: string): LanguageDefinition | null {
  const text = content.slice(0, 6000);
  const trimmed = text.trim();
  if (!trimmed) return null;

  const first = trimmed.split('\n', 1)[0];
  if (first.startsWith('#!')) {
    if (/python/.test(first)) return byId('python');
    if (/node|deno|bun/.test(first)) return byId('javascript');
    if (/ruby/.test(first)) return byId('ruby');
    if (/php/.test(first)) return byId('php');
    return byId('shell');
  }
  if (/^<!doctype html|^<html[\s>]/i.test(trimmed)) return byId('html');
  if (/^<\?php/.test(trimmed)) return byId('php');
  if (/^<\?xml/.test(trimmed)) return byId('xml');

  if (/^[\[{]/.test(trimmed)) {
    try {
      JSON.parse(content);
      return byId('json');
    } catch {
      /* not strict JSON, keep going */
    }
  }

  if (/^FROM\s+\S+/m.test(trimmed) && /^(RUN|CMD|COPY|WORKDIR|ENTRYPOINT)\s/m.test(trimmed)) return byId('dockerfile');
  if (/^package\s+\w+/m.test(trimmed) && /\bfunc\s+\w+\(/.test(trimmed)) return byId('go');
  if (/\bfn\s+\w+\s*\(/.test(trimmed) && /\b(let\s+mut|println!|impl\s)/.test(trimmed)) return byId('rust');
  if (/\bpublic\s+(static\s+)?class\s+\w+/.test(trimmed) && /System\.out\.print|public\s+static\s+void\s+main/.test(trimmed)) return byId('java');
  if (/\bfun\s+\w+\s*\(/.test(trimmed) && /\b(val|var)\s+\w+/.test(trimmed)) return byId('kotlin');
  if (/#include\s*[<"]/.test(trimmed)) return byId('cpp');
  if (/^\s*using\s+System/m.test(trimmed) || /\bnamespace\s+\w+/.test(trimmed) && /\bclass\s+\w+/.test(trimmed)) return byId('csharp');
  if (/^\s*(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE)\b/im.test(trimmed)) return byId('sql');

  const hasTsTypes = /(:\s*(string|number|boolean|any|void)\b|\binterface\s+\w+|\btype\s+\w+\s*=|<\w+>\()/.test(trimmed);
  const hasJsx = /<[A-Z][\w.]*[\s/>]|<\/\w+>|<>\s*/.test(trimmed) && /(return\s*\(|=>\s*\(|className=)/.test(trimmed);
  const looksJs = /\b(const|let|var|function|import|export|console\.log|=>)\b/.test(trimmed);
  if (looksJs && hasJsx) return byId(hasTsTypes ? 'tsx' : 'jsx');
  if (looksJs && hasTsTypes) return byId('typescript');

  const pyScore =
    (/^\s*def\s+\w+\(.*\):/m.test(trimmed) ? 2 : 0) +
    (/^\s*(import\s+\w+|from\s+[\w.]+\s+import)/m.test(trimmed) && !/[;{]\s*$/m.test(trimmed) ? 1 : 0) +
    (/^\s*class\s+\w+(\(.*\))?:/m.test(trimmed) ? 2 : 0) +
    (/\bprint\(/.test(trimmed) && !/[;{]\s*$/m.test(trimmed) ? 1 : 0) +
    (/^\s*(elif|if __name__)/m.test(trimmed) ? 2 : 0);
  if (pyScore >= 2) return byId('python');

  if (looksJs) return byId('javascript');

  if (/^[.#]?[\w\-\s,>:.#\[\]="']+\{[^}]*:[^}]*;[^}]*\}/m.test(trimmed) || /^@(media|keyframes|import)/m.test(trimmed)) return byId('css');
  if (/^#{1,6}\s+\S/m.test(trimmed) || /^\s*[-*]\s+\S/m.test(trimmed) && /\*\*|\[.+\]\(.+\)/.test(trimmed)) return byId('markdown');
  if (/^\[[\w.\-]+\]\s*$/m.test(trimmed) && /^\w[\w\-]*\s*=\s*\S/m.test(trimmed)) return byId('toml');
  if (/^\s*[\w\-]+:\s*(\S.*)?$/m.test(trimmed) && !/[;{}()]/.test(trimmed.split('\n').slice(0, 5).join('\n'))) return byId('yaml');
  if (/^(set -e|echo |export \w+=|cd |sudo |apt |npm |git )/m.test(trimmed)) return byId('shell');

  return null;
}

/** Filename first, then fall back to what the code looks like. */
export function detectLanguage(filename: string, content: string): LanguageDefinition {
  const plain = LANGUAGES[LANGUAGES.length - 1];
  const byName = detectLanguageByFilename(filename);
  if (byName.id !== plain.id) return byName;
  return detectLanguageByContent(content) || plain;
}
