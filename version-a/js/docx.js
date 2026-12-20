// Minimal valid .docx (OOXML) writer in pure JavaScript. No dependencies.
// Builds an uncompressed ZIP with the required WordprocessingML parts.

import { parseBlocks } from './markdown.js';

const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function xmlEscape(value = '') {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
    }[char]));
}

/* ---------- Inline Markdown -> runs ---------- */
function inlineRuns(text, fmt = {}, depth = 0) {
  const runs = [];
  const push = (value, extra = {}) => { if (value) runs.push({ text: value, ...fmt, ...extra }); };
  const pushNested = (value, extra) => {
    for (const run of inlineRuns(value, { ...fmt, ...extra }, depth + 1)) runs.push(run);
  };
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const link = rest.match(/^!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/);
    if (link) { pushNested(link[1] || 'image', {}); i += link[0].length; continue; }
    if (depth < 4) {
      if (text.startsWith('***', i)) {
        const end = text.indexOf('***', i + 3);
        if (end > i + 3) { pushNested(text.slice(i + 3, end), { bold: true, italic: true }); i = end + 3; continue; }
      }
      if (text.startsWith('**', i) || text.startsWith('__', i)) {
        const mark = text.slice(i, i + 2);
        const end = text.indexOf(mark, i + 2);
        if (end > i + 2) { pushNested(text.slice(i + 2, end), { bold: true }); i = end + 2; continue; }
      }
      if (text.startsWith('~~', i)) {
        const end = text.indexOf('~~', i + 2);
        if (end > i + 2) { pushNested(text.slice(i + 2, end), { strike: true }); i = end + 2; continue; }
      }
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) { push(text.slice(i + 1, end), { code: true }); i = end + 1; continue; }
    }
    if (depth < 4 && (text[i] === '*' || text[i] === '_')) {
      const mark = text[i];
      const prev = i === 0 ? '' : text[i - 1];
      // Stars may open anywhere (also after a space); underscores may not open inside a word.
      const opensWord = mark === '*' ? true : !/[\w_]/.test(prev);
      const end = text.indexOf(mark, i + 1);
      if (opensWord && !/\s/.test(text[i + 1] || '') && end > i + 1) {
        pushNested(text.slice(i + 1, end), { italic: true });
        i = end + 1;
        continue;
      }
    }
    let j = i + 1;
    while (j < text.length && !'*_`~[!'.includes(text[j])) j += 1;
    push(text.slice(i, j));
    i = j;
  }
  return runs;
}

function runXml(run) {
  const props = [];
  if (run.bold) props.push('<w:b/>');
  if (run.italic) props.push('<w:i/>');
  if (run.strike) props.push('<w:strike/>');
  if (run.code) props.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/>');
  const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : '';
  const parts = String(run.text).split('\n').map((line) => `<w:t xml:space="preserve">${xmlEscape(line)}</w:t>`);
  return `<w:r>${rPr}${parts.join('<w:br/>')}</w:r>`;
}

function runsXml(text) {
  return inlineRuns(String(text || '')).map(runXml).join('');
}

function paragraph(runs, { style, indent, border } = {}) {
  const pPr = [];
  if (style) pPr.push(`<w:pStyle w:val="${style}"/>`);
  if (indent) pPr.push(`<w:ind w:left="${indent}"/>`);
  if (border) pPr.push('<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr>');
  return `<w:p>${pPr.length ? `<w:pPr>${pPr.join('')}</w:pPr>` : ''}${runs}</w:p>`;
}

function tableXml(block) {
  const columns = Math.max(1, block.header.length);
  const totalWidth = 9026; // A4 text width with 1 inch margins, in twips.
  const colWidth = Math.floor(totalWidth / columns);
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('');
  const cellXml = (text, header, column) => {
    const align = block.align[column];
    const jc = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
    const runs = header ? `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>` : runsXml(text);
    return `<w:tc><w:tcPr><w:tcW w:w="${colWidth}" w:type="dxa"/></w:tcPr>`
      + `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${jc}"/></w:pPr>${runs}</w:p></w:tc>`;
  };
  const headerRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${block.header.map((cell, index) => cellXml(cell, true, index)).join('')}</w:tr>`;
  const bodyRows = block.rows.map((row) => `<w:tr>${row.map((cell, index) => cellXml(cell, false, index)).join('')}</w:tr>`).join('');
  const grid = Array.from({ length: columns }, () => `<w:gridCol w:w="${colWidth}"/>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${colWidth * columns}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${headerRow}${bodyRows}</w:tbl>`;
}

function blocksToXml(markdown) {
  const out = [];
  for (const block of parseBlocks(markdown)) {
    if (block.type === 'heading') {
      const level = Math.min(3, block.level);
      out.push(paragraph(runsXml(block.text), { style: `Heading${level}` }));
    } else if (block.type === 'paragraph') {
      out.push(paragraph(runsXml(block.text)));
    } else if (block.type === 'quote') {
      out.push(paragraph(runsXml(block.text), { style: 'Quote' }));
    } else if (block.type === 'code') {
      for (const line of block.text.split('\n')) {
        out.push(paragraph(`<w:r><w:t xml:space="preserve">${xmlEscape(line)}</w:t></w:r>`, { style: 'Code' }));
      }
    } else if (block.type === 'hr') {
      out.push(paragraph('', { border: true }));
    } else if (block.type === 'table') {
      out.push(tableXml(block));
    } else if (block.type === 'list') {
      const start = block.ordered ? (block.start || 1) : 1;
      block.items.forEach((item, index) => {
        const marker = block.ordered ? `${start + index}. ` : '• ';
        const indent = 360 + item.indent * 360;
        const prefix = `<w:r><w:t xml:space="preserve">${xmlEscape(marker)}</w:t></w:r>`;
        out.push(paragraph(prefix + runsXml(item.text), { indent }));
      });
    }
  }
  // Word expects a paragraph after the last table and in an empty document.
  if (!out.length || out[out.length - 1].startsWith('<w:tbl>')) out.push(paragraph(''));
  return out.join('');
}

/* ---------- ZIP (stored, no compression) ---------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function zipStore(files) {
  const encoder = new TextEncoder();
  const entries = files.map((file) => ({
    name: encoder.encode(file.name),
    data: typeof file.data === 'string' ? encoder.encode(file.data) : file.data
  }));
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const entry of entries) {
    const crc = crc32(entry.data);
    const local = new Uint8Array(30 + entry.name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, entry.data.length, true);
    lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, entry.name.length, true);
    local.set(entry.name, 30);
    chunks.push(local, entry.data);

    const cd = new Uint8Array(46 + entry.name.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, entry.data.length, true);
    cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, entry.name.length, true);
    cv.setUint32(42, offset, true);
    cd.set(entry.name, 46);
    central.push(cd);
    offset += local.length + entry.data.length;
  }

  const centralSize = central.reduce((sum, item) => sum + item.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + eocd.length);
  let pos = 0;
  for (const chunk of chunks) { out.set(chunk, pos); pos += chunk.length; }
  for (const item of central) { out.set(item, pos); pos += item.length; }
  out.set(eocd, pos);
  return out;
}

/* ---------- OOXML parts ---------- */
const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`;

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="320" w:after="140"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="260" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="220" w:after="100"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="480"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="C64531"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr></w:style>
</w:styles>`;

function coreXml(title) {
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xmlEscape(title || 'Untitled document')}</dc:title><dc:creator>Tungsten Write</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
}

/** Build a valid .docx file as bytes from a title and Markdown body. */
export function buildDocx(title, markdown) {
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${blocksToXml(markdown)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipStore([
    { name: '[Content_Types].xml', data: CONTENT_TYPES },
    { name: '_rels/.rels', data: ROOT_RELS },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: STYLES },
    { name: 'word/_rels/document.xml.rels', data: DOCUMENT_RELS },
    { name: 'docProps/core.xml', data: coreXml(title) }
  ]);
}

/** Download the document as a .docx file. */
export function exportDocxFile(filename, title, markdown) {
  const bytes = buildDocx(title, markdown);
  const blob = new Blob([bytes], { type: MIME });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return bytes;
}

export { MIME as DOCX_MIME };
