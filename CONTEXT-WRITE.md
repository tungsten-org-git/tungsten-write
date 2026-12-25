# Handoff context: Tungsten Write

Use this file as the starting context in a new chat for work on **Tungsten Write** only. It lives in the `tungsten-write` repo as `CONTEXT-WRITE.md`. Each chat has its own private workspace folder, so shared files must come from the Hugging Face repo or its GitHub mirror.

## Project

- Hugging Face remote (shared source): `https://huggingface.co/spaces/tungsten-org/tungsten-write`
- GitHub mirror: `https://github.com/tungsten-org-git/tungsten-write`
- Local clone: `repos/tungsten-write` in your own chat workspace, branch `main`, clean
- Remote HEAD on `main`: both remotes must match local `main`; check with `git log -1 --oneline`
- Live Version A (PWA): https://tungsten-org-tungsten-write.static.hf.space/
- Focus mode: https://tungsten-org-tungsten-write.static.hf.space/?mode=focus
- Version B (single file): https://tungsten-org-tungsten-write.static.hf.space/version-b/tungsten-write.html

## First step in a new chat

Pull the repo so you have the latest files and `AGENTS.md`:

```bash
git pull --ff-only origin main
```

If this clone has no `github` remote yet, add it:

```bash
git remote add github https://github.com/tungsten-org-git/tungsten-write.git
```

Read `AGENTS.md` in the repo root before you change anything. It holds the project-wide rules for all Tungsten repos. Every change must be pushed to both remotes; you may push to either first, but mirror the same commit to the other.

## What the app is

Browser-only Markdown editor. Version A is a PWA; Version B is one offline HTML file. No backend, no accounts, no network calls. Part of the Tungsten suite under `tungsten-org`.

Features:

- Markdown editor + live preview. Supports headings, bold, italic, strikethrough, inline code, fenced code, links, images, blockquotes, ordered/unordered lists, task lists, Markdown tables and horizontal rules.
- Word, character and reading-time counter.
- Autosave to `localStorage` (debounced 250 ms, flushed on tab hide and unload). Sidebar to create, switch and delete documents.
- Focus / Zen mode via `?mode=focus`; `Esc` exits.
- Export: `.md`, standalone styled `.html`, print-ready `.pdf` (browser print dialog → Save as PDF), lightweight `.docx` (pure JS: uncompressed ZIP + CRC32, `word/document.xml`, `word/styles.xml`, core properties; tables become real Word tables with a bold header row).
- Backup contract: `{ app: "tungsten-write", version: 1, state: { docs: [], activeId, settings } }`. Settings → Export JSON / Import / Reset.
- Offline PWA with service worker cache and "Download Offline HTML" button.
- Dark/light themes, shared Tungsten tokens, 48px top bar.

## Files

```
repos/tungsten-write/
  AGENTS.md                  (project-wide rules, copy from every repo root)
  CONTEXT-WRITE.md           (this file)
  README.md
  index.html                 (HF Space landing / redirect)
  build.config.json
  scripts/build-single.mjs   (shared esbuild pipeline)
  scripts/build.mjs          (runs build-single.mjs, copies to version-b/tungsten-write.html, enforces < 500 KB)
  version-a/                 (PWA source of truth)
    index.html
    css/ tokens.css base.css shell.css components.css write.css
    js/ main.js storage.js markdown.js exporters.js docx.js shell.js backup.js metrics.js install.js
    icons/ manifest.json sw.js
  version-b/                 (generated: index.html and tungsten-write.html, currently about 106 KB each, under the 500 KB budget)
```



## Recent commits

1. `059fe92` Initial Tungsten Write app
2. `635cc4d` / `3e61a1d` Merge Hugging Face Space initial commit / keep HF git attributes
3. `b789f67` Fix mobile top bar overlap and add Markdown table support to preview and DOCX export
4. `fe7d676` Bump service worker cache so clients load the updated top bar and table styles
5. `4c2927a` Clarify PDF/DOCX export scope and add backup reminder
6. History rewrite on 2026-12-20: every commit now lists only `tungsten-fern <tungsten-fern@users.noreply.huggingface.co>` as author and committer; AI and co-author lines were removed. Old SHAs are superseded. Local backup ref `refs/backup/pre-clean` holds the old head.
7. `ed84a64` Add project rules and Write handoff context
8. `e0ec2b4` Fix Markdown emphasis, lists, word count and DOCX formatting bugs
9. Latest commit adds the GitHub mirror and push rules (check `git log -1 --oneline` for the SHA)

Commit `4c2927a` changed: README, `version-a/js/main.js` (settings text), rebuilt `version-b/`. The wording now says `.pdf` is "print-ready" and `.docx` is "lightweight", not full Word layout parity. Settings has a JSON backup reminder.

## Build

`node scripts/build.mjs` from the `tungsten-write` repo. Without a global esbuild, set `ESBUILD_BIN` to the esbuild binary in your workspace tools (for example `.tools/node_modules/.bin/esbuild`), or use `npx esbuild` if the network is available.

The build fails if Version B exceeds 500 KB. Rebuild Version B after every source change and commit it with the source.

## Rules for work on this repo

- Work only in `tungsten-write`. Do not touch other apps' repos unless the user asks for a shared/org change.
- Edit existing files before creating new ones. Keep writes brief and in simple English. Keep wording truthful: no "zero dependencies" claim; say "zero runtime CDN dependencies" if needed.
- Do not use `git push --force` or rewrite remote history. Preserve newer remote commits on both remotes. Push every change to Hugging Face and GitHub with the same commit. You may push to either first, but mirror the same commit to the other before you finish (see below).
- Commit as `tungsten-fern <tungsten-fern@users.noreply.huggingface.co>` with no AI attribution or co-author footer. Do not commit tokens or keys.
- For shared facts, also update the org README and every repo that states the same fact.

## Push to both remotes (Hugging Face and GitHub)

Every change must go to both remotes with the same commit. You may push to either first, but always mirror to the other in the same task.

Hugging Face: environment variable `token` holds the HF token. Use the `tungsten-fern` account (not the Space owner name):

```bash
AUTH="Basic $(printf 'tungsten-fern:%s' "$token" | base64 -w0)"
GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.extraheader GIT_CONFIG_VALUE_0="Authorization: $AUTH" git push origin main
```

GitHub: environment variable `tokengithubtwo` holds the token for the `tungstenferngit` account:

```bash
AUTH_GH="Basic $(printf 'x-access-token:%s' "$tokengithubtwo" | base64 -w0)"
GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.extraheader GIT_CONFIG_VALUE_0="Authorization: $AUTH_GH" git push github main
```

Keep the commit author as `tungsten-fern <tungsten-fern@users.noreply.huggingface.co>` on both remotes. Never write either token into a file, commit, remote URL or chat.

Verify that local, Hugging Face and GitHub `main` match:

```bash
git rev-parse HEAD
git ls-remote https://huggingface.co/spaces/tungsten-org/tungsten-write refs/heads/main
git ls-remote https://github.com/tungsten-org-git/tungsten-write.git refs/heads/main
```

If either remote has newer commits, fetch and merge or rebase local work onto them, then push to both remotes. If a push is rejected because a remote changed, make a fresh clone in `/tmp`, fetch the local repo, `git reset --soft FETCH_HEAD`, re-commit, and push to both. Do not force push. If either push fails, report which remote is missing the commit.

## Testing notes

- Playwright browser tests may not run until its packages and Chromium binaries are installed in the chat's `.tools` folder. Earlier smoke tests for Write passed before a workspace restore.
- Real print-to-PDF dialog, opening the `.docx` in Word/LibreOffice, and visual review on real screens were not exercised.
- Check the result with one build (and a focused test only if logic changed). State clearly what was and was not checked.

## Suite context (only if needed)

Sibling repos: `README` (org card), `tungsten-shell`, `tungsten-xray`, `tungsten-calc`, `tungsten-calc-lite`, `openpolyglot`, `openpolyglot-lite`. Every repo has a copy of `AGENTS.md` at its root. Each repo also has a GitHub mirror in `tungsten-org-git`. The org README describes Write in one row. Shared contract: backup JSON `{ app: 'tungsten-<name>', version: 1, state }`. Tungsten X-Ray resets its 10 free scans each local day; that does not affect Write. X-Ray keeps its last chain, today's scan cache and recent scans under `xray:` keys. The suite site (https://tungsten-suite.tungsten-org.workers.dev/) hosts copies of the apps and a one-file suite backup; its source is in `tungsten-site`. Version A apps send an anonymous page-open count (no cookies, no IDs) to the suite counter; single-file builds send nothing. Every app includes `js/metrics.js` and `js/install.js` from `tungsten-shell` and dispatches `tungsten:task-done` after a completed task (Write: after an export).
