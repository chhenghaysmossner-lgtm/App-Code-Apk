# Yosuke 陽介 — Mobile code editor (v1.0.3)

Android code editor built with React + CodeMirror 6 + Capacitor.

## v1.0.3
- **Run folder**: Explorer → ⋮ on a folder → *Run folder*. Runs the website (index.html) or the JS/TS/React app (main.jsx, index.js, App.tsx ...) in that folder.
- Multi-file projects: `import` / `export ... from` / `import()` between local files now work (JS, JSX, TS, TSX), plus `import './style.css'`, JSON and images.
- `<script type="module" src="main.js">` in index.html loads the whole module graph.
- Run on a JS/TS/React file offers **this file** or any folder in the project.
- JSX/TS compile needs internet (Babel/React from CDN); plain JS modules work offline.

## v1.0.1
- **Run** button: full-screen result page (Result / Console), × returns to the editor.
- Website runs: pick the folder to run (index.html), links between pages, CSS/JS/images from the project.
- Also runs JavaScript, React (JSX/TSX, needs internet), SVG, JSON, Markdown.
- **Auto** language option (by file name, then by code).
- Delete project from the Explorer.

## Run locally
```
npm install
npm run dev
```
