// Zero-dependency exporters: Markdown, standalone HTML, print PDF and DOCX.

import { downloadText } from './backup.js';
import { exportDocxFile } from './docx.js';
import { escapeHtml, renderMarkdown } from './markdown.js';

export function slugify(title) {
  const slug = String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'untitled';
}

export function exportMarkdown(doc) {
  const name = `${slugify(doc.title)}.md`;
  downloadText(name, doc.content || '', 'text/markdown');
  return name;
}

const HTML_STYLE = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 760px; padding: 48px 24px 72px; color: #1a2230; background: #fffdf8;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; font-size: 17px; line-height: 1.65; }
h1, h2, h3, h4, h5, h6 { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; line-height: 1.2; margin: 1.6em 0 0.5em; }
h1 { font-size: 2.1rem; margin-top: 0; } h2 { font-size: 1.55rem; } h3 { font-size: 1.25rem; }
p { margin: 0 0 1em; } a { color: #c64531; } img { max-width: 100%; height: auto; border-radius: 8px; }
blockquote { margin: 1.2em 0; padding: 0.2em 1em; border-left: 4px solid #c64531; color: #4b5563; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.88em; background: #f1ece1; padding: 0.12em 0.35em; border-radius: 5px; }
pre { background: #f1ece1; padding: 14px 16px; border-radius: 10px; overflow-x: auto; }
pre code { background: none; padding: 0; }
hr { border: 0; border-top: 1px solid #e3dccf; margin: 2em 0; }
ul, ol { padding-left: 1.4em; margin: 0 0 1em; } li { margin: 0.25em 0; }
li.task { list-style: none; margin-left: -1.3em; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
.table-wrap { overflow-x: auto; }
th, td { border: 1px solid #e3dccf; padding: 6px 10px; text-align: left; }
@media print { body { max-width: none; padding: 0; background: #fff; color: #000; } a { color: #000; } }
`;

export function buildStandaloneHtml(doc) {
  const title = doc.title || 'Untitled document';
  const body = renderMarkdown(doc.content || '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Tungsten Write">
<title>${escapeHtml(title)}</title>
<style>${HTML_STYLE}</style>
</head>
<body>
<article>
${body}
</article>
</body>
</html>
`;
}

export function exportHtml(doc) {
  const name = `${slugify(doc.title)}.html`;
  downloadText(name, buildStandaloneHtml(doc), 'text/html');
  return name;
}

/** Print-ready PDF via the browser print dialog and @media print styles. */
export function exportPdf() {
  window.print();
}

export function exportDocx(doc) {
  const name = `${slugify(doc.title)}.docx`;
  exportDocxFile(name, doc.title, doc.content || '');
  return name;
}
