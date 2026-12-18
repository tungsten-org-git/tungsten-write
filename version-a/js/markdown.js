// Zero-dependency Markdown parser for Tungsten Write.
// Produces safe HTML for the live preview and a block list for DOCX export.

export function escapeHtml(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function safeUrl(url) {
  const value = String(url || '').trim();
  if (/^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i.test(value)) return value;
  return '#';
}

/** Inline Markdown -> HTML. Input is escaped before any tags are added. */
export function renderInline(source) {
  const codeSpans = [];
  let text = escapeHtml(source).replace(/`([^`]+)`/g, (_, code) => {
    codeSpans.push(code);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });

  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, url) =>
    `<img src="${safeUrl(url)}" alt="${alt}" loading="lazy">`
  );
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, url) =>
    `<a href="${safeUrl(url)}" target="_blank" rel="noopener">${label}</a>`
  );
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  text = text.replace(/(^|[^_\w])_([^_\n]+)_/g, '$1<em>$2</em>');
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  text = text.replace(/\u0000(\d+)\u0000/g, (_, index) => `<code>${codeSpans[Number(index)]}</code>`);
  return text;
}

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const HR_RE = /^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/;
const TABLE_SEP_CELL_RE = /^:?-+:?$/;

function splitTableRow(line) {
  let text = String(line || '').trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);
  const cells = [];
  let cell = '';
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '\\' && text[i + 1] === '|') { cell += '|'; i += 1; continue; }
    if (char === '|') { cells.push(cell.trim()); cell = ''; continue; }
    cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

function tableAlignments(line) {
  if (!String(line || '').includes('|')) return null;
  const cells = splitTableRow(line);
  if (!cells.length || !cells.every((cell) => TABLE_SEP_CELL_RE.test(cell))) return null;
  return cells.map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

function isTableStart(lines, index) {
  if (index + 1 >= lines.length) return false;
  const header = lines[index];
  if (!header.includes('|')) return false;
  const align = tableAlignments(lines[index + 1]);
  if (!align) return false;
  return splitTableRow(header).length === align.length;
}

/** Parse Markdown into a flat block list. */
export function parseBlocks(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^\s*```(\S*)\s*$/);
    if (fence) {
      const code = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push({ type: 'code', lang: fence[1] || '', text: code.join('\n') });
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() });
      index += 1;
      continue;
    }

    if (HR_RE.test(line.trim())) {
      blocks.push({ type: 'hr' });
      index += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push({ type: 'quote', text: quote.join('\n') });
      continue;
    }

    if (isTableStart(lines, index)) {
      const header = splitTableRow(line);
      const align = tableAlignments(lines[index + 1]);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        const cells = splitTableRow(lines[index]);
        rows.push(header.map((_, column) => cells[column] ?? ''));
        index += 1;
      }
      blocks.push({ type: 'table', align, header, rows });
      continue;
    }

    if (LIST_RE.test(line)) {
      const items = [];
      while (index < lines.length && LIST_RE.test(lines[index])) {
        const match = lines[index].match(LIST_RE);
        const indent = Math.min(3, Math.floor(match[1].replace(/\t/g, '  ').length / 2));
        let text = match[3];
        let checked = null;
        const task = text.match(/^\[([ xX])\]\s+(.*)$/);
        if (task) {
          checked = task[1].toLowerCase() === 'x';
          text = task[2];
        }
        items.push({ text, indent, checked });
        index += 1;
      }
      blocks.push({ type: 'list', ordered: /\d/.test(line.trim()[0]), items });
      continue;
    }

    const paragraph = [];
    while (index < lines.length && lines[index].trim()) {
      const current = lines[index];
      if (paragraph.length && (HEADING_RE.test(current) || LIST_RE.test(current) || /^\s*```/.test(current) || /^\s*>\s?/.test(current) || HR_RE.test(current.trim()) || isTableStart(lines, index))) break;
      paragraph.push(current.trim());
      index += 1;
    }
    blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
  }

  return blocks;
}

function renderTable(block) {
  const alignAttr = (index) => (block.align[index] ? ` style="text-align:${block.align[index]}"` : '');
  const head = block.header.map((cell, index) => `<th${alignAttr(index)}>${renderInline(cell)}</th>`).join('');
  const body = block.rows.map((row) => `<tr>${row.map((cell, index) => `<td${alignAttr(index)}>${renderInline(cell)}</td>`).join('')}</tr>`).join('');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderList(block) {
  const tag = block.ordered ? 'ol' : 'ul';
  const items = block.items.map((item) => {
    const indent = item.indent ? ` style="margin-left:${item.indent * 1.2}rem"` : '';
    if (item.checked !== null) {
      return `<li class="task"${indent}><input type="checkbox" disabled${item.checked ? ' checked' : ''}> ${renderInline(item.text)}</li>`;
    }
    return `<li${indent}>${renderInline(item.text)}</li>`;
  }).join('');
  return `<${tag}>${items}</${tag}>`;
}

/** Render Markdown to safe HTML for the preview pane. */
export function renderMarkdown(markdown) {
  return parseBlocks(markdown).map((block) => {
    if (block.type === 'heading') return `<h${block.level}>${renderInline(block.text)}</h${block.level}>`;
    if (block.type === 'paragraph') return `<p>${renderInline(block.text).replace(/\n/g, '<br>')}</p>`;
    if (block.type === 'list') return renderList(block);
    if (block.type === 'table') return renderTable(block);
    if (block.type === 'code') return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
    if (block.type === 'quote') return `<blockquote>${renderInline(block.text).replace(/\n/g, '<br>')}</blockquote>`;
    if (block.type === 'hr') return '<hr>';
    return '';
  }).join('\n');
}
