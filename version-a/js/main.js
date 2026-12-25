// Tungsten Write — Markdown editor with live preview, autosave and exporters.

import {
  backupSectionHtml,
  esc,
  icon,
  initShell,
  mountBackupControls,
  openModal,
  toast
} from './shell.js';
import { exportDocx, exportHtml, exportMarkdown, exportPdf } from './exporters.js';
import { renderMarkdown } from './markdown.js';
import './install.js';
import { trackEvent, trackPageView } from './metrics.js';
import {
  activeDoc,
  countWords,
  createId,
  defaultState,
  loadState,
  normalizeState,
  readingMinutes,
  resetState,
  saveState
} from './storage.js';

const $ = (selector) => document.querySelector(selector);
const focusMode = new URLSearchParams(location.search).get('mode') === 'focus';

let state = loadState();
let saveTimer = null;
let savedAt = Date.now();

const els = {
  docList: $('#doc-list'),
  title: $('#doc-title'),
  titleTop: $('#doc-title-top'),
  editor: $('#editor'),
  preview: $('#preview'),
  wordCount: $('#word-count'),
  charCount: $('#char-count'),
  readTime: $('#read-time'),
  saveStatus: $('#save-status'),
  togglePreview: $('#toggle-preview'),
  focusBtn: $('#focus-btn'),
  focusExit: $('#focus-exit')
};

/* ---------- Persistence ---------- */
function setSaveStatus(text) {
  if (els.saveStatus) els.saveStatus.textContent = text;
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const ok = saveState(state);
  savedAt = Date.now();
  setSaveStatus(ok ? 'Saved' : 'Storage full');
  return ok;
}

function scheduleSave() {
  setSaveStatus('Saving…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 250);
}

/* ---------- Rendering ---------- */
function renderSidebar() {
  if (!els.docList) return;
  els.docList.innerHTML = state.docs.map((doc) => {
    const active = doc.id === state.activeId;
    const words = countWords(doc.content);
    const title = doc.title || 'Untitled document';
    return `<div class="doc-item${active ? ' is-active' : ''}">
      <button type="button" class="doc-open" data-open-doc="${esc(doc.id)}"${active ? ' aria-current="true"' : ''}>
        <span class="doc-item__title">${esc(title)}</span>
        <span class="doc-item__meta">${words} ${words === 1 ? 'word' : 'words'}</span>
      </button>
      <button type="button" class="doc-delete" data-delete-doc="${esc(doc.id)}" aria-label="Delete ${esc(title)}" title="Delete document">${icon('x')}</button>
    </div>`;
  }).join('');
}

function updateCounters() {
  const doc = activeDoc(state);
  const words = countWords(doc.content);
  if (els.wordCount) els.wordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  if (els.charCount) els.charCount.textContent = `${doc.content.length} ${doc.content.length === 1 ? 'character' : 'characters'}`;
  const minutes = readingMinutes(words);
  if (els.readTime) els.readTime.textContent = `${minutes} min read`;
}

function updatePreview() {
  if (!els.preview) return;
  const doc = activeDoc(state);
  const html = renderMarkdown(doc.content || '');
  els.preview.innerHTML = html || '<p class="preview-empty">Live preview appears here as you write.</p>';
}

function renderEditor() {
  const doc = activeDoc(state);
  if (els.title) els.title.value = doc.title;
  if (els.titleTop) els.titleTop.textContent = doc.title || 'Untitled document';
  if (els.editor) els.editor.value = doc.content;
  updatePreview();
  updateCounters();
  setSaveStatus('Saved');
}

function renderAll() {
  renderSidebar();
  renderEditor();
  const previewOn = state.settings.preview !== false;
  document.body.classList.toggle('preview-hidden', !previewOn);
  if (els.togglePreview) {
    els.togglePreview.setAttribute('aria-pressed', String(previewOn));
    els.togglePreview.textContent = previewOn ? 'Hide preview' : 'Show preview';
  }
}

/* ---------- Document actions ---------- */
function touchActive() {
  const doc = activeDoc(state);
  doc.updatedAt = Date.now();
}

function newDocument() {
  flushSave();
  const now = Date.now();
  const doc = { id: createId(), title: 'Untitled document', content: '', createdAt: now, updatedAt: now };
  state.docs.unshift(doc);
  state.activeId = doc.id;
  flushSave();
  renderAll();
  if (els.title) {
    els.title.focus();
    els.title.select();
  }
}

function openDocument(id) {
  if (id === state.activeId || !state.docs.some((doc) => doc.id === id)) return;
  flushSave();
  state.activeId = id;
  flushSave();
  renderAll();
  document.body.classList.remove('nav-open');
  const scrim = $('#sidebar-scrim');
  if (scrim) scrim.hidden = true;
  els.editor?.focus();
}

function deleteDocument(id) {
  const doc = state.docs.find((item) => item.id === id);
  if (!doc) return;
  openModal({
    title: 'Delete document?',
    html: `<p class="modal-lead">Delete “${esc(doc.title || 'Untitled document')}”? This cannot be undone.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn--secondary" data-delete-cancel>Cancel</button>
        <button type="button" class="btn btn--danger" data-delete-confirm>Delete</button>
      </div>`,
    onMount(modal, close) {
      modal.querySelector('[data-delete-cancel]')?.addEventListener('click', close);
      modal.querySelector('[data-delete-confirm]')?.addEventListener('click', () => {
        state.docs = state.docs.filter((item) => item.id !== id);
        if (!state.docs.length) {
          const settings = state.settings;
          state = defaultState();
          state.settings = settings;
        }
        if (!state.docs.some((item) => item.id === state.activeId)) state.activeId = state.docs[0].id;
        flushSave();
        renderAll();
        close();
        toast('Document deleted.');
      });
    }
  });
}

/* ---------- Settings ---------- */
function openSettings() {
  openModal({
    title: 'Settings',
    html: `<section class="settings-section">
      <h3>${icon('info')} Tungsten Write</h3>
      <p class="settings-about">Markdown editor with live preview, instant local autosave and zero-dependency exporters: .md, .html, print-ready .pdf and lightweight .docx. Export JSON below keeps a backup. Clearing browser cache or site data wipes your documents from this browser.</p>
      <div class="settings-links">
        <a class="btn btn--secondary btn--sm" href="?mode=focus">${icon('sun')} Open Focus mode</a>
      </div>
    </section>
    ${backupSectionHtml()}`,
    onMount(modal) {
      mountBackupControls(modal, {
        app: 'write',
        label: 'Tungsten Write',
        getState: () => state,
        applyState: (next) => {
          state = normalizeState(next);
          flushSave();
          renderAll();
        },
        onReset: () => {
          state = resetState();
          flushSave();
          renderAll();
        }
      });
    }
  });
}

/* ---------- Events ---------- */
function wireEvents() {
  $('#new-doc')?.addEventListener('click', newDocument);
  $('#settings-btn')?.addEventListener('click', openSettings);

  els.docList?.addEventListener('click', (event) => {
    const open = event.target.closest('[data-open-doc]');
    if (open) {
      openDocument(open.dataset.openDoc);
      return;
    }
    const remove = event.target.closest('[data-delete-doc]');
    if (remove) deleteDocument(remove.dataset.deleteDoc);
  });

  els.title?.addEventListener('input', () => {
    const doc = activeDoc(state);
    doc.title = els.title.value;
    if (els.titleTop) els.titleTop.textContent = doc.title || 'Untitled document';
    touchActive();
    scheduleSave();
    renderSidebar();
  });

  els.editor?.addEventListener('input', () => {
    const doc = activeDoc(state);
    doc.content = els.editor.value;
    touchActive();
    updatePreview();
    updateCounters();
    scheduleSave();
    renderSidebar();
  });

  els.togglePreview?.addEventListener('click', () => {
    state.settings.preview = state.settings.preview === false;
    flushSave();
    renderAll();
  });

  document.querySelectorAll('[data-export]').forEach((button) => {
    button.addEventListener('click', () => {
      const doc = activeDoc(state);
      flushSave();
      const format = button.dataset.export;
      try {
        if (format === 'md') {
          toast(`Markdown exported: ${exportMarkdown(doc)}`);
        } else if (format === 'html') {
          toast(`HTML exported: ${exportHtml(doc)}`);
        } else if (format === 'docx') {
          toast(`Word document exported: ${exportDocx(doc)}`);
        } else if (format === 'pdf') {
          exportPdf();
          toast('Print dialog opened. Choose “Save as PDF”.');
        }
        window.dispatchEvent(new Event('tungsten:task-done'));
        trackEvent('task_done');
      } catch (error) {
        toast(error?.message || 'Could not export this document.');
      }
    });
  });

  els.focusExit?.addEventListener('click', (event) => {
    event.preventDefault();
    location.href = location.pathname;
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      flushSave();
      toast('Saved locally.');
    }
    if (event.key === 'Escape' && focusMode) {
      location.href = location.pathname;
    }
  });

  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });
}

function boot() {
  trackPageView();
  if (focusMode) document.body.classList.add('focus-mode');
  initShell({
    themeKey: 'write.theme',
    defaultTheme: 'light',
    offlineFile: '../version-b/index.html',
    app: 'write'
  });
  if (!window.__TUNGSTEN_SINGLE_FILE__ && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  if (els.focusBtn) {
    els.focusBtn.href = focusMode ? location.pathname : '?mode=focus';
    els.focusBtn.textContent = focusMode ? 'Exit focus' : 'Focus';
  }
  wireEvents();
  renderAll();
  if (!focusMode) els.editor?.focus();
}

boot();
