/* Kitora browser OCR. User documents are read locally; only bundled assets are fetched. */
const BASE = new URL('.', import.meta.url);
const asset = (path) => new URL(path, BASE).href;
export const ENGINE_VERSION = 'Tesseract.js 7.0.0';
export const MODEL_CACHE = 'kitora-models-2.0-642e07800294';
const FILE_LIMIT = 60 * 1024 * 1024;
const MAX_EDGE = 3000;
const MAX_PIXELS = 7_500_000;
let manifestPromise;
let pdfPromise;
let worker = null;
let workerLanguage = '';
let nextJob = 0;
let progressSink = null;
let activeController = null;
const pending = new Map();

function abortError() {
  return new DOMException('Đã dừng nhận dạng. Các trang hoàn tất vẫn được giữ lại.', 'AbortError');
}
function assertActive(signal) { if (signal?.aborted) throw abortError(); }
function notify(callback, value) { if (typeof callback === 'function') callback(value); }

async function getManifest() {
  if (!manifestPromise) manifestPromise = (async () => {
    const url = asset('vendor/assets.json');
    const cache = globalThis.caches ? await caches.open(MODEL_CACHE) : null;
    const cached = cache ? await cache.match(url) : null;
    const response = cached || await fetch(url, { credentials: 'same-origin' });
    if (!response.ok) throw new Error('Không tải được danh sách tài nguyên. Kiểm tra kết nối và thử lại.');
    const data = await response.clone().json();
    if (!Array.isArray(data.assets)) throw new Error('Danh sách tài nguyên không hợp lệ.');
    if (!cached && cache) await cache.put(url, response);
    return data;
  })().catch((error) => { manifestPromise = null; throw error; });
  return manifestPromise;
}

/** Check bundled engine assets in Cache Storage. Shell caching is managed by the app. */
export async function offlineStatus() {
  if (!globalThis.caches) return { ready: false, supported: false, missing: [], bytes: 0, cachedBytes: 0 };
  const manifest = await getManifest();
  const cache = await caches.open(MODEL_CACHE);
  const missing = [];
  let cachedBytes = 0;
  for (const item of manifest.assets) {
    if (await cache.match(asset(item.path))) cachedBytes += item.bytes;
    else missing.push(item.path);
  }
  return { ready: missing.length === 0, supported: true, missing, bytes: manifest.bytes, cachedBytes, assets: manifest.assets.length };
}

/** Download code/models, never documents. Cache resumes after interruption. */
export async function prepareOffline(onProgress) {
  if (!globalThis.caches || !globalThis.isSecureContext) {
    throw new Error('Lưu offline cần HTTPS hoặc địa chỉ localhost trong trình duyệt hỗ trợ.');
  }
  const manifest = await getManifest();
  const cache = await caches.open(MODEL_CACHE);
  let completed = 0;
  let downloaded = 0;
  const queue = [...manifest.assets];
  const emit = () => notify(onProgress, {
    stage: 'download', progress: manifest.bytes ? downloaded / manifest.bytes : 0,
    message: `Đang lưu các bộ xử lý: ${completed}/${manifest.assets.length} tệp`,
    bytes: downloaded, totalBytes: manifest.bytes,
  });
  emit();
  const run = async () => {
    while (queue.length) {
      const item = queue.shift();
      const url = asset(item.path);
      if (!await cache.match(url)) {
        const response = await fetch(url, { credentials: 'same-origin', cache: 'no-cache' });
        if (!response.ok || (response.headers.get('content-type') || '').includes('text/html')) {
          throw new Error(`Không tải được ${item.path.split('/').pop()}. Kết nối mạng rồi thử lại.`);
        }
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength !== item.bytes) throw new Error(`Tài nguyên chưa đầy đủ: ${item.path.split('/').pop()}.`);
        if (crypto.subtle && item.sha256) {
          const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)))
            .map((value) => value.toString(16).padStart(2, '0')).join('');
          if (digest !== item.sha256) throw new Error(`Tài nguyên không khớp: ${item.path.split('/').pop()}.`);
        }
        const headers = new Headers(response.headers);
        headers.delete('content-encoding');
        headers.set('content-length', String(buffer.byteLength));
        await cache.put(url, new Response(buffer, { status: 200, headers }));
      }
      downloaded += item.bytes;
      completed += 1;
      emit();
    }
  };
  try {
    await Promise.all([run(), run(), run()]);
  } catch (error) {
    if (error?.name === 'QuotaExceededError') throw new Error('Trình duyệt thiếu dung lượng lưu offline. Giải phóng bộ nhớ rồi thử lại.');
    throw error;
  }
  try { await navigator.storage?.persist?.(); } catch { /* Storage persistence is optional. */ }
  notify(onProgress, { stage: 'ready', progress: 1, message: 'Các bộ xử lý đã được lưu trên thiết bị.', bytes: downloaded, totalBytes: manifest.bytes });
  return { ready: true, bytes: manifest.bytes, assets: manifest.assets.length };
}

export async function clearOfflineModels() {
  dispose();
  manifestPromise = null;
  if (globalThis.caches) await caches.delete(MODEL_CACHE);
}

function destroyWorker(reason = abortError()) {
  if (worker) worker.terminate();
  worker = null;
  workerLanguage = '';
  for (const job of pending.values()) { clearTimeout(job.timer); job.reject(reason); }
  pending.clear();
}

// The pinned Tesseract.js worker protocol lets cancellation terminate a worker even
// while language data is loading, before the high-level createWorker() resolves.
function workerCall(action, payload, timeout = 180_000) {
  if (!worker) return Promise.reject(new Error('Bộ OCR chưa khởi động.'));
  const jobId = `phuckit-${++nextJob}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      destroyWorker(new Error('OCR mất quá nhiều thời gian trên thiết bị này. Thử ảnh nhỏ hơn hoặc ít trang hơn.'));
    }, timeout);
    pending.set(jobId, { resolve, reject, timer });
    worker.postMessage({ workerId: 'phuckit-browser', jobId, action, payload });
  });
}

async function getWorker(language, signal) {
  assertActive(signal);
  if (worker && workerLanguage === language) return;
  destroyWorker();
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('Trình duyệt này chưa hỗ trợ WebAssembly/Web Worker. Hãy dùng Chrome, Edge, Firefox hoặc Safari mới.');
  }
  worker = new Worker(asset('vendor/tesseract/worker.min.js'));
  worker.onmessage = ({ data }) => {
    if (data.status === 'progress') {
      if (progressSink) progressSink(data.data);
      return;
    }
    const job = pending.get(data.jobId);
    if (!job) return;
    pending.delete(data.jobId);
    clearTimeout(job.timer);
    if (data.status === 'resolve') job.resolve(data.data);
    else job.reject(new Error(typeof data.data === 'string' ? data.data : 'Không nhận dạng được tài liệu.'));
  };
  worker.onerror = () => destroyWorker(new Error('Không khởi động được bộ OCR. Nếu đang offline, hãy tải đầy đủ bộ OCR trước.'));
  await workerCall('load', { options: { lstmOnly: true, corePath: asset('vendor/tesseract'), logging: false } }, 90_000);
  assertActive(signal);
  await workerCall('loadLanguage', {
    langs: language.split('+'),
    options: { langPath: asset('vendor/tessdata').replace(/\/$/, ''), gzip: false, lstmOnly: true, cacheMethod: 'none' },
  }, 120_000);
  assertActive(signal);
  await workerCall('initialize', { langs: language, oem: 1, config: {} }, 90_000);
  await workerCall('setParameters', { params: { tessedit_pageseg_mode: '3', preserve_interword_spaces: '1', user_defined_dpi: '300' } });
  workerLanguage = language;
}

function fileType(file) {
  if (!(file instanceof Blob)) throw new Error('Hãy chọn ảnh hoặc tệp PDF trên thiết bị.');
  const name = file.name || '';
  if (file.size > FILE_LIMIT) throw new Error('Mỗi tệp tối đa 60 MB. Hãy tách PDF lớn thành nhiều phần.');
  if (!file.size) throw new Error('Tệp đang trống.');
  if (file.type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (/^image\/(jpeg|png|webp|bmp|gif|avif)$/.test(file.type) || /\.(jpe?g|png|webp|bmp|gif|avif)$/i.test(name)) return 'image';
  throw new Error('Hỗ trợ PDF, JPG, PNG, WEBP, BMP, GIF và AVIF. TIFF/HEIC cần đổi sang PNG hoặc JPG trước.');
}

export function parsePageRange(value, totalPages, maxPages = 30) {
  const limit = Math.min(100, Math.max(1, Number(maxPages) || 30));
  const source = String(value || '').trim();
  const result = new Set();
  if (!source || source.toLowerCase() === 'all') {
    if (totalPages > limit) throw new Error(`Tài liệu có ${totalPages} trang. Mỗi lượt tối đa ${limit} trang; nhập khoảng trang, ví dụ 1-${limit}.`);
    for (let page = 1; page <= totalPages; page += 1) result.add(page);
  } else {
    for (const piece of source.split(',')) {
      const match = piece.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!match) throw new Error('Khoảng trang chưa đúng. Ví dụ: 1-3, 5, 8-10.');
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : start;
      if (start < 1 || end < start || end > totalPages) throw new Error(`Trang phải từ 1 đến ${totalPages}, với khoảng tăng dần.`);
      if (end - start + 1 > limit) throw new Error(`Mỗi lượt tối đa ${limit} trang.`);
      for (let page = start; page <= end; page += 1) result.add(page);
      if (result.size > limit) throw new Error(`Mỗi lượt tối đa ${limit} trang.`);
    }
  }
  return [...result].sort((a, b) => a - b);
}

async function pdfLibrary() {
  if (!pdfPromise) pdfPromise = import(asset('vendor/pdfjs/pdf.mjs')).then((pdf) => {
    pdf.GlobalWorkerOptions.workerSrc = asset('vendor/pdfjs/pdf.worker.mjs');
    return pdf;
  }).catch((error) => { pdfPromise = null; throw error; });
  return pdfPromise;
}

async function openPdf(file) {
  const pdf = await pdfLibrary();
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: asset('vendor/pdfjs/cmaps/'), cMapPacked: true,
    standardFontDataUrl: asset('vendor/pdfjs/standard_fonts/'),
    wasmUrl: asset('vendor/pdfjs/wasm/'),
    isEvalSupported: false, enableXfa: false, useWorkerFetch: true,
  });
  try { return await task.promise; }
  catch (error) {
    await task.destroy();
    if (error?.name === 'PasswordException') throw new Error('PDF có mật khẩu. Hãy mở khóa bằng mật khẩu của bạn trước khi nhận dạng.');
    throw new Error('Không đọc được PDF. Tệp có thể bị hỏng hoặc dùng định dạng chưa hỗ trợ.');
  }
}

function canvasSize(width, height, maximum = MAX_EDGE) {
  const ratio = Math.min(1, maximum / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)), ratio };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}

async function imageCanvas(file, rotation = 0, maxEdge = MAX_EDGE) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const angle = ((Number(rotation) || 0) % 360 + 360) % 360;
    if (![0, 90, 180, 270].includes(angle)) throw new Error('Góc xoay phải là 0°, 90°, 180° hoặc 270°.');
    const swap = angle === 90 || angle === 270;
    const size = canvasSize(swap ? img.naturalHeight : img.naturalWidth, swap ? img.naturalWidth : img.naturalHeight, maxEdge);
    const canvas = makeCanvas(size.width, size.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(angle * Math.PI / 180);
    const width = img.naturalWidth * size.ratio, height = img.naturalHeight * size.ratio;
    ctx.drawImage(img, -width / 2, -height / 2, width, height);
    return canvas;
  } catch (error) {
    if (error.message?.startsWith('Góc xoay')) throw error;
    throw new Error('Không mở được ảnh. Hãy thử lưu lại ảnh ở định dạng JPG hoặc PNG.');
  } finally { URL.revokeObjectURL(url); }
}

async function pdfCanvas(document, pageNumber, rotation = 0, maxEdge = MAX_EDGE, signal) {
  assertActive(signal);
  const page = await document.getPage(pageNumber);
  const angle = ((page.rotate || 0) + Number(rotation || 0)) % 360;
  const natural = page.getViewport({ scale: 2.6, rotation: angle });
  const size = canvasSize(natural.width, natural.height, maxEdge);
  const viewport = page.getViewport({ scale: 2.6 * size.ratio, rotation: angle });
  const canvas = makeCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const render = page.render({ canvasContext: canvas.getContext('2d', { willReadFrequently: true }), viewport, background: '#ffffff' });
  const cancel = () => render.cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  try { await render.promise; }
  catch (error) { if (signal?.aborted) throw abortError(); throw error; }
  finally { signal?.removeEventListener('abort', cancel); page.cleanup(); }
  return canvas;
}

function enhanceCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data;
  // Mild contrast and greyscale preserve thin Vietnamese diacritics. No destructive thresholding.
  for (let index = 0; index < pixels.length; index += 4) {
    const grey = 0.299 * pixels[index] + 0.587 * pixels[index + 1] + 0.114 * pixels[index + 2];
    const value = Math.max(0, Math.min(255, (grey - 127.5) * 1.15 + 127.5));
    pixels[index] = pixels[index + 1] = pixels[index + 2] = value;
  }
  ctx.putImageData(image, 0, 0);
}

function releaseCanvas(canvas) { if (canvas) { canvas.width = 1; canvas.height = 1; } }

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Không tạo được ảnh để OCR.')), 'image/png'));
}

function wordsFromBlocks(blocks) {
  const words = [];
  for (const block of blocks || []) for (const paragraph of block.paragraphs || [])
    for (const line of paragraph.lines || []) for (const word of line.words || []) {
      if (!word.text) continue;
      words.push({ text: word.text, confidence: Number.isFinite(word.confidence) ? word.confidence : null, bbox: { ...word.bbox } });
    }
  return words;
}

function textFromItems(items) {
  let text = '';
  for (const item of items || []) {
    if (typeof item.str !== 'string') continue;
    text += item.str;
    text += item.hasEOL ? '\n' : ' ';
  }
  return text.replace(/[ \t]+\n/g, '\n').trim();
}

export async function inspectFile(file) {
  const type = fileType(file);
  if (type === 'image') return { type, pageCount: 1, pages: 1, hasTextLayer: false, name: file.name, size: file.size };
  const doc = await openPdf(file);
  try {
    const page = await doc.getPage(1);
    const text = textFromItems((await page.getTextContent()).items);
    return { type, pageCount: doc.numPages, pages: doc.numPages, hasTextLayer: text.length > 20, name: file.name, size: file.size };
  } finally { await doc.destroy(); }
}

export async function renderPreview(file, { page = 1, rotation = 0, maxEdge = 1500 } = {}) {
  const type = fileType(file);
  let doc; let canvas;
  try {
    if (type === 'pdf') doc = await openPdf(file);
    if (doc && (!Number.isInteger(page) || page < 1 || page > doc.numPages)) throw new Error('Trang xem trước không hợp lệ.');
    canvas = doc ? await pdfCanvas(doc, page, rotation, maxEdge) : await imageCanvas(file, rotation, maxEdge);
    return { imageDataUrl: canvas.toDataURL('image/jpeg', .88), width: canvas.width, height: canvas.height, page, totalPages: doc?.numPages || 1 };
  } finally { releaseCanvas(canvas); if (doc) await doc.destroy(); }
}

export async function extractPdfText(file, { pageRange = '', maxPages = 30, onPage, signal } = {}) {
  if (fileType(file) !== 'pdf') throw new Error('Trích xuất lớp chữ chỉ áp dụng cho PDF.');
  const doc = await openPdf(file);
  try {
    const selected = parsePageRange(pageRange, doc.numPages, maxPages);
    const pages = [];
    for (const pageNumber of selected) {
      assertActive(signal);
      const page = await doc.getPage(pageNumber);
      const text = textFromItems((await page.getTextContent()).items);
      const result = { page: pageNumber, text, confidence: null, words: [], width: 0, height: 0, sourceName: file.name, engine: 'PDF.js — lớp chữ có sẵn' };
      pages.push(result); await onPage?.(result); page.cleanup();
    }
    return pages;
  } finally { await doc.destroy(); }
}

/** Sequential per-page recognition; no external processing service receives the file. */
export async function recognizeFile(file, options = {}) {
  if (activeController) throw new Error('Một lượt OCR đang chạy. Hãy đợi hoặc dừng lượt hiện tại.');
  const { onProgress, onPage, signal, preprocess = false, pageRange = '', maxPages = 30, rotation = 0 } = options;
  const language = ['vie', 'vie+eng', 'eng'].includes(options.language) ? options.language : 'vie+eng';
  const type = fileType(file);
  const controller = new AbortController();
  activeController = controller;
  const cancel = () => { controller.abort(); destroyWorker(); };
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  let doc; let canvas;
  const pages = [];
  try {
    assertActive(controller.signal);
    notify(onProgress, { stage: 'loading', progress: 0, message: 'Đang đọc tài liệu trên thiết bị…' });
    if (type === 'pdf') doc = await openPdf(file);
    const selected = parsePageRange(pageRange, doc?.numPages || 1, maxPages);
    progressSink = (event) => notify(onProgress, {
      stage: 'initializing', progress: .08 * Math.max(0, Math.min(1, event.progress || 0)),
      message: 'Đang khởi động OCR tiếng Việt…', totalPages: selected.length,
    });
    await getWorker(language, controller.signal);
    for (let index = 0; index < selected.length; index += 1) {
      const pageNumber = selected[index];
      assertActive(controller.signal);
      const emit = (progress, message, stage = 'recognizing') => notify(onProgress, {
        stage, progress: .08 + .92 * (index + progress) / selected.length,
        message, page: pageNumber, totalPages: selected.length,
      });
      emit(0, `Đang chuẩn bị trang ${pageNumber}…`, 'rendering');
      canvas = doc ? await pdfCanvas(doc, pageNumber, rotation, MAX_EDGE, controller.signal) : await imageCanvas(file, rotation);
      const imageDataUrl = canvas.toDataURL('image/jpeg', .90);
      if (preprocess) enhanceCanvas(canvas);
      assertActive(controller.signal);
      progressSink = (event) => {
        if (event.status === 'recognizing text') emit(.05 + .95 * Math.max(0, Math.min(1, event.progress || 0)), `Đang nhận dạng trang ${pageNumber}…`);
      };
      const blob = await canvasBlob(canvas);
      const data = await workerCall('recognize', {
        image: new Uint8Array(await blob.arrayBuffer()), options: {},
        output: { text: true, blocks: true },
      });
      assertActive(controller.signal);
      const result = {
        page: pageNumber, text: String(data.text || '').trim(),
        confidence: Number.isFinite(data.confidence) ? data.confidence : null,
        words: wordsFromBlocks(data.blocks), width: canvas.width, height: canvas.height,
        imageDataUrl, sourceName: file.name || 'ảnh', engine: ENGINE_VERSION,
      };
      pages.push(result);
      await onPage?.(result);
      releaseCanvas(canvas); canvas = null;
      emit(1, `Hoàn tất trang ${pageNumber}.`);
    }
    notify(onProgress, { stage: 'complete', progress: 1, message: `Đã nhận dạng ${pages.length} trang.`, totalPages: pages.length });
    return pages;
  } catch (error) {
    if (controller.signal.aborted || error?.name === 'AbortError') throw abortError();
    destroyWorker(error instanceof Error ? error : new Error(String(error)));
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    progressSink = null;
    activeController = null;
    releaseCanvas(canvas);
    if (doc) await doc.destroy();
  }
}

export function cancelRecognition() { activeController?.abort(); destroyWorker(); }
export function dispose() { cancelRecognition(); progressSink = null; }
