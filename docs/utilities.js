/* Kitora — browser-local text helpers. No network calls or external packages. */

const asText = (value) => String(value ?? '');

export function removeVietnameseMarks(value) {
  return asText(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

export function wordStats(value) {
  const text = asText(value).normalize('NFC');
  const trimmed = text.trim();
  const count = (s) => typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(s)].length
    : [...s].length;
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  return {
    words,
    characters: count(text),
    charactersNoSpaces: count(text.replace(/\s/gu, '')),
    lines: text ? text.split(/\r\n|\r|\n/).length : 0,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/u).filter(Boolean).length : 0,
    readingMinutes: words ? Math.max(1, Math.ceil(words / 200)) : 0,
  };
}

export function changeCase(value, mode = 'upper') {
  const text = asText(value);
  if (mode === 'upper' || mode === 'uppercase') return text.toLocaleUpperCase('vi');
  if (mode === 'lower' || mode === 'lowercase') return text.toLocaleLowerCase('vi');
  const lower = text.toLocaleLowerCase('vi');
  if (mode === 'title') {
    return lower.replace(/\p{L}[\p{L}\p{M}'’\-]*/gu, (word) => {
      const [first, ...rest] = [...word];
      return first.toLocaleUpperCase('vi') + rest.join('');
    });
  }
  if (mode === 'sentence') {
    return lower.replace(/(^\s*|[.!?]\s+|\n\s*)([\p{L}])/gu,
      (_, prefix, letter) => prefix + letter.toLocaleUpperCase('vi'));
  }
  throw new Error('Kiểu chuyển chữ không hợp lệ.');
}

export function normalizeSpaces(value, { preserveLines = true } = {}) {
  const text = asText(value).replace(/\r\n?/g, '\n').normalize('NFC');
  if (!preserveLines) return text.replace(/\s+/gu, ' ').trim();
  return text.split('\n').map((line) => line.replace(/[^\S\n]+/gu, ' ').trim()).join('\n').trim();
}

/** Validate with JSON.parse, but format the original tokens to preserve large
 * integer literals and duplicate keys exactly. Nothing is evaluated as code. */
export function formatJson(value, indent = 2) {
  const source = asText(value);
  try { JSON.parse(source); }
  catch (error) { throw new Error('JSON chưa hợp lệ: ' + error.message); }
  const width = Math.min(8, Math.max(0, Number.isFinite(Number(indent)) ? Math.trunc(Number(indent)) : 2));
  const tokens = source.match(/"(?:\\[\s\S]|[^"\\])*"|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?|[{}\[\],:]/g) || [];
  if (!width) return tokens.join('');
  let result = '', depth = 0;
  const newline = () => '\n' + ' '.repeat(depth * width);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '{' || token === '[') {
      result += token;
      depth++;
      if (tokens[i + 1] !== (token === '{' ? '}' : ']')) result += newline();
    } else if (token === '}' || token === ']') {
      depth--;
      if (tokens[i - 1] !== (token === '}' ? '{' : '[')) result += newline();
      result += token;
    } else if (token === ',') result += ',' + newline();
    else if (token === ':') result += ': ';
    else result += token;
  }
  return result;
}

/** RFC-style quoting with spreadsheet-formula protection. CSV cannot declare
 * column types; use XLSX to preserve identifier types when opening in Excel. */
export function csvCell(value, { safe = true } = {}) {
  let text = asText(value);
  if (safe && /^[\s\uFEFF]*[=+\-@]/u.test(text)) text = "'" + text;
  if (safe && /^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

/** A string is interpreted as tab-separated lines, not inferred OCR columns.
 * An array of arrays is used directly. The result omits the BOM for composition. */
export function textToCsv(value, { delimiter = ',', inputDelimiter = '\t', safe = true } = {}) {
  if (![',', ';', '\t'].includes(delimiter)) throw new Error('Dấu phân cách CSV không hợp lệ.');
  const rows = Array.isArray(value)
    ? value.map((row) => Array.isArray(row) ? row : [row])
    : asText(value).replace(/\r\n?/g, '\n').split('\n').map((line) => line.split(inputDelimiter));
  return rows.map((row) => row.map((cell) => csvCell(cell, { safe })).join(delimiter)).join('\r\n');
}

export function generateStrongPassword(length = 20, { symbols = true } = {}) {
  const size = Number(length);
  if (!Number.isInteger(size) || size < 8 || size > 128) throw new Error('Độ dài mật khẩu phải từ 8 đến 128 ký tự.');
  if (!globalThis.crypto?.getRandomValues) throw new Error('Trình duyệt chưa hỗ trợ bộ tạo số ngẫu nhiên an toàn.');
  const groups = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789'];
  if (symbols) groups.push('!@#$%*-_+?');
  const alphabet = groups.join('');
  let bytes = new Uint8Array(128), position = bytes.length;
  const randomIndex = (max) => {
    const limit = 256 - (256 % max);
    let value;
    do {
      if (position >= bytes.length) { crypto.getRandomValues(bytes); position = 0; }
      value = bytes[position++];
    } while (value >= limit);
    return value % max;
  };
  const characters = groups.map((group) => group[randomIndex(group.length)]);
  while (characters.length < size) characters.push(alphabet[randomIndex(alphabet.length)]);
  for (let i = characters.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [characters[i], characters[j]] = [characters[j], characters[i]];
  }
  return characters.join('');
}

export async function copyText(value) {
  const text = asText(value);
  if (globalThis.navigator?.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return; }
    catch (_) { /* Use the direct user-gesture fallback where available. */ }
  }
  if (!globalThis.document) throw new Error('Sao chép chỉ khả dụng trong trình duyệt.');
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0';
  const active = document.activeElement;
  document.body.append(field);
  field.select();
  let success = false;
  try { success = document.execCommand('copy'); }
  finally { field.remove(); active?.focus?.(); }
  if (!success) throw new Error('Không sao chép được. Hãy chọn nội dung và sao chép thủ công.');
}
