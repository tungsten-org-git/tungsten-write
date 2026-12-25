---
title: Tungsten Write
emoji: ✍️
colorFrom: yellow
colorTo: red
sdk: static
license: mit
pinned: false
short_description: Markdown editor with live preview and offline export
---

# Tungsten Write

A lightweight, browser-only Markdown editor with a live rich preview, instant local autosave and zero-dependency exporters. No account and no backend. One anonymous page-open count goes to our suite counter (no cookies, no IDs); editing and exporting never touch the network.

- **Live (Version A, PWA):** https://tungsten-org-tungsten-write.static.hf.space/
- **Suite site (same app):** https://tungsten-suite.tungsten-org.workers.dev/write/
- **Focus mode:** https://tungsten-org-tungsten-write.static.hf.space/?mode=focus
- **Guide:** [Offline Markdown editor](https://tungsten-suite.tungsten-org.workers.dev/guides/offline-markdown-editor)
- **Single-file offline build (Version B):** [`version-b/tungsten-write.html`](version-b/tungsten-write.html) — about 106 KB, under the 500 KB budget. Open from `file://`, no network needed.

## Features

- **Markdown editor + live rich preview** — headings, bold, italic, strikethrough, inline code, fenced code blocks, links, images, blockquotes, ordered and unordered lists, task lists, tables and horizontal rules. Preview updates as you type.
- **Word, character and reading-time counter** — live under the editor.
- **Instant autosave + document sidebar** — every keystroke saves to `localStorage` (debounced 250 ms, flushed on tab hide and unload). Create, switch and delete documents from the sidebar.
- **Focus / Zen mode** — `?mode=focus` hides the sidebar, top bar and preview, centers the writing area and adds a floating exit button (`Esc` also exits).
- **Zero-dependency exporters**
  - `.md` — raw Markdown.
  - `.html` — standalone, styled, print-friendly HTML file.
  - `.pdf` — print-ready layout via `@media print` and the browser print dialog (choose "Save as PDF").
  - `.docx` — lightweight valid OOXML Word document built in pure JavaScript (uncompressed ZIP + CRC32, `word/document.xml`, `word/styles.xml`, core properties). Markdown tables export as real Word tables with a bold header row. It opens in Word and LibreOffice with basic headings, paragraphs and tables, but it does not promise full Word layout parity.
- **Offline PWA** — service worker caches the whole app, plus a "Download Offline HTML" button that saves the single-file app.
- **Dark and light themes**, shared Tungsten design tokens and 48px top bar.

## Keep a backup

Your documents live in this browser's `localStorage`. Clearing browser cache or site data wipes them. Use **Settings → Export JSON** regularly to save a backup file you can import later or on another device. On the suite site, the landing page can also export and import all apps' data in one file.

## Backup contract

Settings → Backup & reset exports one JSON file shared by every Tungsten app:

```json
{ "app": "tungsten-write", "version": 1, "state": { "docs": [], "activeId": "...", "settings": {} } }
```

Import restores all documents and settings; Reset erases local data and starts with one empty document.

## Run locally

```bash
# Version A (PWA) — any static server
cd version-a && python3 -m http.server 8080

# Version B — no server needed
open version-b/tungsten-write.html
```

## Build Version B

```bash
node scripts/build.mjs
```

`scripts/build.mjs` runs the shared `scripts/build-single.mjs` (esbuild bundle + inline CSS) and copies the result to `version-b/tungsten-write.html`. It fails if the file is over 500 KB. Set `ESBUILD_BIN` to use a local esbuild binary; otherwise it runs `npx esbuild@0.25.10`.

## Structure

```
version-a/          PWA source of truth
  index.html
  css/              tokens, base, shell, components, write
  js/               main, storage, markdown, exporters, docx, shell, backup
  icons/            favicon and app icon
  manifest.json
  sw.js
version-b/          generated single-file build (index.html + tungsten-write.html)
scripts/            build-single.mjs (shared) and build.mjs
build.config.json
```

## Design

Part of the Tungsten suite. Shared design tokens, 48px top bar, offline status pill, theme toggle and backup contract come from [`tungsten-shell`](https://huggingface.co/spaces/tungsten-org/tungsten-shell).

Built by **Tungsten Fern** — X: [@TungstenFern](https://x.com/TungstenFern) — contact: **contact.enforced387@passinbox.com**

MIT License.
