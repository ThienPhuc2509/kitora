/* Kitora — local export without dependencies, remote services or macros.
 * DOCX and XLSX are genuine OOXML packages in a stored ZIP container.
 * XLSX cells use inlineStr + text number format, preserving leading zeroes.
 * Primary format references: https://learn.microsoft.com/office/open-xml/
 */
import { csvCell, copyText } from './utilities.js';
export { copyText };

const encoder = new TextEncoder();
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function validXml(value) {
  let result = '';
  for (const ch of String(value ?? '')) {
    const n = ch.codePointAt(0);
    if (n === 9 || n === 10 || n === 13 || (n >= 32 && n <= 0xD7FF) || (n >= 0xE000 && n <= 0xFFFD) || n >= 0x10000) result += ch;
  }
  return result;
}
function escapeXml(value) {
  return validXml(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function spreadsheetXml(value) {
  // Literal strings looking like OOXML escape sequences must stay literal.
  return escapeXml(String(value ?? '').replace(/_x[0-9a-fA-F]{4}_/g, (m) => '_x005F_' + m.slice(1)));
}
function normalizePages(pages) {
  if (!Array.isArray(pages) || !pages.length) throw new Error('Chưa có kết quả để xuất.');
  return pages.map((page, index) => ({ ...page, page: page?.page ?? index + 1, text: String(page?.text ?? '') }));
}
export function pagesText(pages) { return normalizePages(pages).map((page) => page.text).join('\n\n'); }

export function safeFilename(value = 'phuckit-ocr') {
  const name = String(value || 'phuckit-ocr').normalize('NFC').replace(/\.(pdf|png|jpe?g|webp|bmp|tiff?|txt|json|csv|docx|xlsx)$/i, '');
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[.\s]+$/g, '').slice(0, 110) || 'phuckit-ocr';
}
export function downloadBlob(blob, filename) {
  if (!globalThis.document || !globalThis.URL?.createObjectURL) throw new Error('Tải tệp chỉ khả dụng trong trình duyệt.');
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
  return { filename, bytes: blob.size };
}

export function buildTextBlob(pages) { return new Blob([pagesText(pages)], { type: 'text/plain;charset=utf-8' }); }
export function downloadText(pages, baseName) { return downloadBlob(buildTextBlob(pages), safeFilename(baseName) + '.txt'); }

export function buildJsonBlob(pages) {
  const normalized = normalizePages(pages).map((page) => {
    const result = {
      page: page.page,
      sourceName: String(page.sourceName ?? ''),
      engine: String(page.engine ?? ''),
      confidence: !page.edited && Number.isFinite(page.confidence) ? page.confidence : null,
      edited: Boolean(page.edited),
      text: page.text,
    };
    for (const key of ['model', 'language', 'markdown', 'width', 'height', 'words', 'blocks', 'tables']) {
      if (page.edited && ['words','blocks','tables'].includes(key)) continue;
      if (page[key] !== undefined) result[key] = page[key];
    }
    return result;
  });
  return new Blob([JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), pages: normalized }, null, 2)], { type: 'application/json;charset=utf-8' });
}
export function downloadJson(pages, baseName) { return downloadBlob(buildJsonBlob(pages), safeFilename(baseName) + '.json'); }

/** Tab characters delimit columns. Plain OCR spacing is never guessed as a
 * table. Each line stays a single cell unless it actually contains a tab. */
export function pageRows(page) {
  const text = String(page?.text ?? '').replace(/\r\n?/g, '\n');
  return text.split('\n').map((line) => line.split('\t'));
}
export function buildCsvBlob(pages) {
  const normalized = normalizePages(pages);
  const body = [];
  let maxColumns = 1;
  for (const page of normalized) {
    pageRows(page).forEach((cells, index) => {
      maxColumns = Math.max(maxColumns, cells.length);
      body.push([String(page.sourceName ?? ''), String(page.page), String(index + 1), ...cells]);
    });
  }
  const header = ['Tệp', 'Trang', 'Dòng', ...Array.from({ length: maxColumns }, (_, i) => maxColumns === 1 ? 'Nội dung' : 'Cột ' + (i + 1))];
  const rows = [header, ...body].map((row) => {
    while (row.length < maxColumns + 3) row.push('');
    return row.map((value) => csvCell(value)).join(',');
  });
  return new Blob(['\uFEFF', rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
export function downloadCsv(pages, baseName) { return downloadBlob(buildCsvBlob(pages), safeFilename(baseName) + '.csv'); }

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let n = 0; n < 8; n++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let result = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) result = crcTable[(result ^ bytes[i]) & 255] ^ (result >>> 8);
  return (result ^ 0xFFFFFFFF) >>> 0;
}
function zipPackage(files, mime) {
  if (files.length > 65535) throw new Error('Tệp xuất có quá nhiều thành phần.');
  const parts = [], central = [];
  let offset = 0, centralSize = 0;
  const date = new Date();
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  for (const [path, contents] of files) {
    const name = encoder.encode(path), data = typeof contents === 'string' ? encoder.encode(contents) : contents;
    if (data.length > 0xFFFFFFFF || offset + data.length > 0xFFFFFFFF) throw new Error('Tệp quá lớn để xuất trên trình duyệt.');
    const checksum = crc32(data);
    const local = new Uint8Array(30), lh = new DataView(local.buffer);
    lh.setUint32(0, 0x04034B50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x800, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, checksum, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
    parts.push(local, name, data);
    const entry = new Uint8Array(46), ch = new DataView(entry.buffer);
    ch.setUint32(0, 0x02014B50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x800, true);
    ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, checksum, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(entry, name);
    centralSize += entry.length + name.length;
    offset += local.length + name.length + data.length;
  }
  const end = new Uint8Array(22), eh = new DataView(end.buffer);
  eh.setUint32(0, 0x06054B50, true); eh.setUint16(8, files.length, true); eh.setUint16(10, files.length, true);
  eh.setUint32(12, centralSize, true); eh.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: mime });
}

function coreProperties(baseName) {
  const now = new Date().toISOString();
  return XML + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    '<dc:title>' + escapeXml(safeFilename(baseName)) + '</dc:title><dc:creator>Kitora</dc:creator><cp:lastModifiedBy>Kitora</cp:lastModifiedBy>' +
    '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
}
function rootRelationships(mainFile) {
  return XML + '<Relationships xmlns="' + REL_NS + '">' +
    '<Relationship Id="rId1" Type="' + OFFICE_REL + '/officeDocument" Target="' + mainFile + '"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
}
function wordParagraph(line) {
  const runs = String(line).split('\t').map((piece, i) => (i ? '<w:r><w:tab/></w:r>' : '') + '<w:r><w:t xml:space="preserve">' + escapeXml(piece) + '</w:t></w:r>').join('');
  return '<w:p>' + runs + '</w:p>';
}
export function buildDocxBlob(pages, baseName) {
  const normalized = normalizePages(pages);
  const content = normalized.map((page, index) => (index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '') +
    page.text.replace(/\r\n?/g, '\n').split('\n').map(wordParagraph).join('')).join('');
  const document = XML + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + content +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
  const styles = XML + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="24"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
  const contentTypes = XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
  return zipPackage([
    ['[Content_Types].xml', contentTypes], ['_rels/.rels', rootRelationships('word/document.xml')],
    ['docProps/core.xml', coreProperties(baseName)], ['word/document.xml', document], ['word/styles.xml', styles],
    ['word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + REL_NS + '"><Relationship Id="rId1" Type="' + OFFICE_REL + '/styles" Target="styles.xml"/></Relationships>'],
  ], MIME.docx);
}
export async function downloadDocx(pages, baseName) { return downloadBlob(buildDocxBlob(pages, baseName), safeFilename(baseName) + '.docx'); }

function columnName(number) {
  let result = '', n = number;
  while (n) { n--; result = String.fromCharCode(65 + n % 26) + result; n = Math.floor(n / 26); }
  return result;
}
function worksheet(rows, merges = []) {
  if (rows.length > 1048576) throw new Error('Vượt giới hạn số dòng của Excel.');
  const columns = rows.reduce((max, row) => Math.max(max, row.length), 1);
  if (columns > 16384) throw new Error('Vượt giới hạn số cột của Excel.');
  const data = rows.map((row, r) => '<row r="' + (r + 1) + '">' + row.map((cell, c) => {
    if (cell.length > 32767) throw new Error('Một dòng vượt 32.767 ký tự của ô Excel. Hãy chia dòng hoặc xuất TXT.');
    return '<c r="' + columnName(c + 1) + (r + 1) + '" s="0" t="inlineStr"><is><t xml:space="preserve">' + spreadsheetXml(cell) + '</t></is></c>';
  }).join('') + '</row>').join('');
  const ranges = [];
  for (const merge of merges) {
    const { row, col, rowspan, colspan } = merge;
    if (![row, col, rowspan, colspan].every(Number.isInteger) || row < 0 || col < 0 || rowspan < 1 || colspan < 1 || row + rowspan > rows.length || col + colspan > columns) {
      throw new Error('Dữ liệu ô gộp của bảng chưa hợp lệ. Hãy xuất TXT hoặc JSON để đối chiếu.');
    }
    if (rowspan === 1 && colspan === 1) continue;
    const range = { r1: row, c1: col, r2: row + rowspan - 1, c2: col + colspan - 1 };
    if (ranges.some((other) => range.r1 <= other.r2 && range.r2 >= other.r1 && range.c1 <= other.c2 && range.c2 >= other.c1)) {
      throw new Error('Bảng có các ô gộp chồng nhau. Hãy kiểm tra lại kết quả nhận dạng.');
    }
    for (let r = range.r1; r <= range.r2; r++) {
      for (let c = range.c1; c <= range.c2; c++) {
        if ((r !== row || c !== col) && rows[r][c]) throw new Error('Ô gộp che dữ liệu khác trong bảng. Hãy kiểm tra lại trước khi xuất Excel.');
      }
    }
    ranges.push(range);
  }
  const merged = ranges.length ? '<mergeCells count="' + ranges.length + '">' + ranges.map((range) => '<mergeCell ref="' + columnName(range.c1 + 1) + (range.r1 + 1) + ':' + columnName(range.c2 + 1) + (range.r2 + 1) + '"/>').join('') + '</mergeCells>' : '';
  return XML + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:' + columnName(columns) + rows.length + '"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="' + columns + '" width="' + (columns === 1 ? '100' : '28') + '" customWidth="1"/></cols><sheetData>' + data + '</sheetData>' + merged + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
}
export function buildXlsxBlob(pages, baseName) {
  const normalized = normalizePages(pages);
  const sheets = [];
  for (const page of normalized) {
    sheets.push({ name: 'Trang ' + page.page, rows: pageRows(page), merges: [] });
    if (Array.isArray(page.tables)) page.tables.forEach((table, i) => {
      if (!Array.isArray(table?.rows) || !table.rows.length) return;
      const rows = table.rows.map((row) => (Array.isArray(row) ? row : [row]).map((cell) => String(cell ?? '')));
      sheets.push({ name: 'Trang ' + page.page + ' - Bảng ' + (i + 1), rows, merges: Array.isArray(table.merges) ? table.merges : [] });
    });
  }
  const usedNames = new Set();
  const names = sheets.map((sheet) => {
    const base = validXml(sheet.name).replace(/[\\/*?:\[\]]/g, '-').replace(/^'+|'+$/g, '').slice(0, 31) || 'Trang';
    let name = base, suffix = 2;
    while (usedNames.has(name.toLocaleLowerCase())) {
      const ending = ' (' + suffix++ + ')';
      name = base.slice(0, 31 - ending.length) + ending;
    }
    usedNames.add(name.toLocaleLowerCase());
    return name;
  });
  const workbook = XML + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + OFFICE_REL + '"><bookViews><workbookView/></bookViews><sheets>' + sheets.map((_, i) => '<sheet name="' + escapeXml(names[i]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>';
  const relations = XML + '<Relationships xmlns="' + REL_NS + '">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + OFFICE_REL + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rIdStyles" Type="' + OFFICE_REL + '/styles" Target="styles.xml"/></Relationships>';
  const styles = XML + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Arial"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const contentTypes = XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>';
  return zipPackage([
    ['[Content_Types].xml', contentTypes], ['_rels/.rels', rootRelationships('xl/workbook.xml')], ['docProps/core.xml', coreProperties(baseName)],
    ['xl/workbook.xml', workbook], ['xl/_rels/workbook.xml.rels', relations], ['xl/styles.xml', styles],
    ...sheets.map((sheet, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', worksheet(sheet.rows, sheet.merges)]),
  ], MIME.xlsx);
}
export async function downloadXlsx(pages, baseName) { return downloadBlob(buildXlsxBlob(pages, baseName), safeFilename(baseName) + '.xlsx'); }
