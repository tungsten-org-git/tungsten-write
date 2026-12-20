// Local document store for Tungsten Write. One localStorage key, instant saves.

import { markdownToText } from './markdown.js';

export const STORAGE_KEY = 'tungsten-write.v1';

export function createId() {
  return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function defaultState() {
  const now = Date.now();
  const doc = {
    id: createId(),
    title: 'Untitled document',
    content: '',
    createdAt: now,
    updatedAt: now
  };
  return {
    version: 1,
    activeId: doc.id,
    docs: [doc],
    settings: { preview: true }
  };
}

function normalizeDoc(raw) {
  const now = Date.now();
  const id = typeof raw?.id === 'string' && raw.id ? raw.id : createId();
  return {
    id,
    title: typeof raw?.title === 'string' ? raw.title : 'Untitled document',
    content: typeof raw?.content === 'string' ? raw.content : '',
    createdAt: Number.isFinite(raw?.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw?.updatedAt) ? raw.updatedAt : now
  };
}

/** Accept any saved or imported object and return a valid state. */
export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return defaultState();
  const docs = Array.isArray(raw.docs) ? raw.docs.map(normalizeDoc) : [];
  if (!docs.length) return defaultState();
  const activeId = docs.some((doc) => doc.id === raw.activeId) ? raw.activeId : docs[0].id;
  return {
    version: 1,
    activeId,
    docs,
    settings: {
      preview: raw.settings?.preview !== false
    }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be blocked */
  }
  return defaultState();
}

export function activeDoc(state) {
  return state.docs.find((doc) => doc.id === state.activeId) || state.docs[0];
}

export function countWords(text) {
  const trimmed = markdownToText(text).trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function readingMinutes(words) {
  return words ? Math.max(1, Math.ceil(words / 200)) : 0;
}
