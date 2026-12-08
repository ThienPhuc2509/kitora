import { assertWorkingImage } from './background-math.js';

const DIST = new URL('../', import.meta.url);
const MANIFEST_URL = new URL('optional-ai/background/assets.json', DIST).href;
const MANIFEST_CACHE = 'phuckit-background-manifest-v1';
const PREFIX = 'phuckit-background-';
const MAX_ASSET = 25 * 1024 * 1024;
const MAX_TOTAL = 300 * 1024 * 1024;
let manifestPromise, worker, workerVersion, pending, operation, serial = 0;
let memoryVersion, storageLimited = false;
const memoryAssets = new Map();

const abortError = () => new DOMException('Đã dừng xử lý.', 'AbortError');
const checkAbort = signal => { if (signal?.aborted) throw abortError(); };
const hex = bytes => [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
const progress = (callback, fraction, message) => callback?.({ progress: Math.max(0, Math.min(1, fraction)), message });
const cacheName = manifest => PREFIX + manifest.version;

function clearMemory() {
  memoryAssets.clear(); memoryVersion = undefined; storageLimited = false;
}

function useMemoryVersion(manifest) {
  if (memoryVersion !== manifest.version) {
    clearMemory(); memoryVersion = manifest.version;
  }
}

function assetURL(path) {
  if (typeof path !== 'string' || !/^optional-ai\/background\/[a-zA-Z0-9_./-]+$/.test(path) ||
      path.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Đường dẫn bộ AI chưa hợp lệ.');
  }
  return new URL(path, DIST).href;
}

function validateManifest(input) {
  if (!input || !/^[a-zA-Z0-9._-]{1,120}$/.test(input.version || '') ||
      typeof input.modelName !== 'string' || !Array.isArray(input.assets) || !input.assets.length || input.assets.length > 128) {
    throw new Error('Thông tin bộ xóa nền chưa hợp lệ. Hãy tải lại trang.');
  }
  const entries = new Map(); let total = 0;
  for (const asset of input.assets) {
    assetURL(asset.path);
    if (entries.has(asset.path) || !Number.isSafeInteger(asset.bytes) || asset.bytes < 1 || asset.bytes > MAX_ASSET ||
        !/^[a-f0-9]{64}$/.test(asset.sha256 || '')) throw new Error('Danh sách tài nguyên AI chưa hợp lệ.');
    entries.set(asset.path, asset); total += asset.bytes;
  }
  if (total > MAX_TOTAL) throw new Error('Bộ AI vượt giới hạn dung lượng.');
  for (const key of ['module', 'mjs', 'wasm']) {
    if (!entries.has(input.runtime?.[key])) throw new Error('Bộ chạy AI chưa đầy đủ.');
  }
  const model = input.model;
  if (!model || !Array.isArray(model.parts) || !model.parts.length || model.parts.length > 32 ||
      !Number.isInteger(model.width) || !Number.isInteger(model.height) || model.width < 32 || model.height < 32 ||
      model.width > 2048 || model.height > 2048 || typeof model.inputName !== 'string' || typeof model.outputName !== 'string') {
    throw new Error('Cấu hình mô hình chưa hợp lệ.');
  }
  const partPaths = new Set();
  for (const part of model.parts) {
    const entry = entries.get(part.path);
    if (!entry || entry.bytes !== part.bytes || entry.sha256 !== part.sha256 || partPaths.has(part.path)) {
      throw new Error('Trọng số mô hình chưa đầy đủ.');
    }
    partPaths.add(part.path);
  }
  return { ...input, bytes: total };
}

async function getManifest() {
  if (!manifestPromise) manifestPromise = (async () => {
    let stable;
    try { stable = await caches.open(MANIFEST_CACHE); } catch { /* A clear storage error is shown when preparing. */ }
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(MANIFEST_URL, { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
      if (!response.ok || response.redirected) throw new Error('Không lấy được thông tin bộ AI.');
      const text = await response.text();
      if (text.length > 262144) throw new Error('Thông tin bộ AI quá lớn.');
      const manifest = validateManifest(JSON.parse(text));
      if (stable) {
        try { await stable.put(MANIFEST_URL, new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } })); } catch { /* Online preparation will report a storage failure. */ }
      }
      return manifest;
    } catch (error) {
      const cached = stable && await stable.match(MANIFEST_URL);
      if (cached) {
        try { return validateManifest(await cached.json()); } catch { /* An invalid manifest is not used. */ }
      }
      throw new Error('Chưa tải được bộ xóa nền. Kết nối mạng rồi thử lại.');
    } finally { clearTimeout(timeout); }
  })().catch(error => { manifestPromise = null; throw error; });
  return manifestPromise;
}

async function manifestIsCached(manifest) {
  try {
    const stable = await caches.open(MANIFEST_CACHE), saved = await stable.match(MANIFEST_URL);
    if (!saved) return false;
    // This is the same normalized manifest written by getManifest/saveManifest.
    // Assets alone are insufficient: the next offline page and SW need it too.
    return JSON.stringify(validateManifest(await saved.json())) === JSON.stringify(manifest);
  } catch { return false; }
}

async function saveManifest(manifest, signal) {
  checkAbort(signal);
  if (await manifestIsCached(manifest)) return true;
  try {
    const stable = await caches.open(MANIFEST_CACHE);
    await stable.put(MANIFEST_URL, new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }));
    checkAbort(signal);
    return true;
  } catch (error) {
    checkAbort(signal);
    console.warn('[Kitora background manifest cache]', error?.name || 'Error', error?.message || String(error));
    if (error?.name === 'QuotaExceededError') storageLimited = true;
    return false; // Online/session inference remains available.
  }
}

function waitFor(promise, signal) {
  checkAbort(signal);
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const abort = () => reject(abortError());
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

async function validCached(cache, asset, signal) {
  checkAbort(signal);
  const response = await cache.match(assetURL(asset.path));
  if (!response || !response.ok) return false;
  const blob = await response.blob();
  if (blob.size !== asset.bytes) { await cache.delete(assetURL(asset.path)); return false; }
  const bytes = await blob.arrayBuffer();
  checkAbort(signal);
  const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
  checkAbort(signal);
  if (digest !== asset.sha256) { await cache.delete(assetURL(asset.path)); return false; }
  return true;
}

async function assetCache(manifest) {
  try {
    if (!globalThis.caches || !globalThis.crypto?.subtle) throw new Error('Unsupported browser');
    return await caches.open(cacheName(manifest));
  } catch {
    throw new Error('Trình duyệt chưa cho phép lưu bộ AI. Hãy mở bằng Chrome, Edge hoặc Safari qua HTTPS và cho phép dữ liệu trang web.');
  }
}

async function statusFor(manifest) {
  useMemoryVersion(manifest);
  let cachedBytes = 0, availableBytes = 0;
  try {
    const cache = await assetCache(manifest);
    for (const asset of manifest.assets) {
      if (await validCached(cache, asset)) { cachedBytes += asset.bytes; availableBytes += asset.bytes; }
      else if (memoryAssets.get(asset.path)?.byteLength === asset.bytes) availableBytes += asset.bytes;
    }
    const manifestReady = await manifestIsCached(manifest);
    const ready = manifestReady && cachedBytes === manifest.bytes;
    const sessionReady = availableBytes === manifest.bytes || Boolean(worker && workerVersion === manifest.version);
    return { ready, bytes: manifest.bytes, cachedBytes, modelName: manifest.modelName, storageAvailable: true,
      manifestReady, sessionReady, storageLimited: !ready && storageLimited,
      warning: !ready && storageLimited ? 'Bộ AI dùng được trong phiên này; chưa lưu đủ để dùng offline.' :
        !manifestReady ? 'Chưa lưu được thông tin bộ AI để dùng offline.' : '' };
  } catch {
    return { ready: false, bytes: manifest.bytes, cachedBytes, modelName: manifest.modelName, storageAvailable: false,
      sessionReady: Boolean(worker && workerVersion === manifest.version), storageLimited,
      warning: 'Trình duyệt chưa cho phép lưu đầy đủ bộ AI.' };
  }
}

export async function getBackgroundStatus() {
  return statusFor(await getManifest());
}

function contentType(path) {
  return /\.m?js$/.test(path) ? 'text/javascript' : /\.wasm$/.test(path) ? 'application/wasm' :
    /\.json$/.test(path) ? 'application/json' : /\.(txt|md)$/.test(path) ? 'text/plain' : 'application/octet-stream';
}

async function storeVerifiedAsset(asset, bytes, cache, signal) {
  checkAbort(signal);
  try {
    await cache.put(assetURL(asset.path), new Response(bytes, { headers: {
      'Content-Type': contentType(asset.path), 'Content-Length': String(asset.bytes), 'X-Kitora-SHA256': asset.sha256
    } }));
    memoryAssets.delete(asset.path);
    return true;
  } catch (error) {
    console.warn('[Kitora background cache]', error?.name || 'Error', error?.message || String(error));
    checkAbort(signal);
    if (error?.name === 'QuotaExceededError') {
      // Only already verified bytes reach this function. Keep them for this
      // session without removing other app data or claiming offline readiness.
      memoryAssets.set(asset.path, bytes);
      storageLimited = true;
      return false;
    }
    throw new Error('Trình duyệt chưa lưu được bộ AI. Hãy tải lại trang rồi thử lại.');
  }
}

async function downloadAsset(asset, cache, signal, onBytes) {
  checkAbort(signal);
  const response = await fetch(assetURL(asset.path), { credentials: 'same-origin', cache: 'no-store', signal });
  if (!response.ok || response.redirected || (response.headers.get('Content-Type') || '').includes('text/html')) {
    throw new Error('Không tải được một phần bộ AI. Kiểm tra kết nối rồi bấm thử lại.');
  }
  const bytes = new Uint8Array(asset.bytes); let offset = 0;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    try {
      while (true) {
        checkAbort(signal);
        const { value, done } = await reader.read();
        if (done) break;
        if (offset + value.byteLength > bytes.length) throw new Error('Tài nguyên AI có dung lượng không đúng. Hãy tải lại trang.');
        bytes.set(value, offset); offset += value.byteLength; onBytes(offset);
      }
    } finally { try { await reader.cancel(); } catch { /* The stream may already be closed. */ } }
  } else {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== bytes.length) throw new Error('Bộ AI chưa tải đầy đủ. Hãy thử lại.');
    bytes.set(new Uint8Array(buffer)); offset = buffer.byteLength; onBytes(offset);
  }
  checkAbort(signal);
  if (offset !== bytes.length) throw new Error('Bộ AI chưa tải đầy đủ. Hãy thử lại.');
  const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
  if (digest !== asset.sha256) throw new Error('Bộ AI tải về chưa khớp dữ liệu gốc. Hãy tải lại trang rồi thử lại.');
  checkAbort(signal);
  await storeVerifiedAsset(asset, bytes, cache, signal);
}

async function prepareAssets({ signal, onProgress, retryStorage = false } = {}) {
  progress(onProgress, 0, 'Đang kiểm tra bộ xóa nền…');
  const manifest = await waitFor(getManifest(), signal), cache = await assetCache(manifest);
  useMemoryVersion(manifest);
  if (retryStorage) storageLimited = false;
  await saveManifest(manifest, signal);
  let complete = 0;
  for (const asset of manifest.assets) {
    checkAbort(signal);
    const cached = await validCached(cache, asset, signal);
    if (cached) memoryAssets.delete(asset.path);
    if (!cached) {
      const memory = memoryAssets.get(asset.path);
      if (memory?.byteLength === asset.bytes) {
        if (retryStorage) await storeVerifiedAsset(asset, memory, cache, signal);
      } else {
        await downloadAsset(asset, cache, signal, loaded => progress(onProgress,
          (complete + loaded) / manifest.bytes,
          `Đang tải bộ AI${storageLimited ? ' cho phiên này' : ''} · ${((complete + loaded) / 1048576).toFixed(1)} / ${(manifest.bytes / 1048576).toFixed(1)} MB`));
      }
    }
    complete += asset.bytes;
    progress(onProgress, complete / manifest.bytes, complete === manifest.bytes ?
      (storageLimited ? 'Bộ AI đã sẵn sàng trong phiên này; chưa lưu đủ để dùng offline.' : 'Bộ AI đã sẵn sàng trên thiết bị.') :
      (storageLimited ? 'Đang chuẩn bị bộ AI trong phiên này…' : 'Đang kiểm tra các phần đã lưu…'));
  }
  checkAbort(signal);
  return manifest;
}

function beginOperation(signal) {
  if (operation) throw new Error('Bộ xóa nền đang bận. Hãy dừng tác vụ trước khi thử lại.');
  checkAbort(signal);
  const controller = new AbortController();
  const externalAbort = () => controller.abort();
  signal?.addEventListener('abort', externalAbort, { once: true });
  const current = { controller, finish() {
    signal?.removeEventListener('abort', externalAbort);
    if (operation === current) operation = null;
  } };
  operation = current;
  return current;
}

export async function prepareBackground({ onProgress, signal } = {}) {
  const current = beginOperation(signal);
  try {
    const manifest = await prepareAssets({ onProgress, signal: current.controller.signal, retryStorage: true });
    return await statusFor(manifest);
  } finally {
    if (current.controller.signal.aborted) clearMemory();
    current.finish();
  }
}

function stopWorker(error = abortError()) {
  worker?.terminate(); worker = null; workerVersion = undefined;
  const task = pending; pending = null;
  task?.reject(error);
}

async function bytesForAsset(manifest, path, signal) {
  checkAbort(signal);
  const memory = memoryAssets.get(path);
  if (memory) return memory;
  const asset = manifest.assets.find(entry => entry.path === path);
  const cache = await assetCache(manifest), response = await cache.match(assetURL(path));
  if (!asset || !response) throw new Error('Một phần bộ AI đã bị xóa. Kết nối mạng rồi thử lại.');
  const data = new Uint8Array(await response.arrayBuffer());
  checkAbort(signal);
  if (data.byteLength !== asset.bytes) throw new Error('Bộ AI chưa đầy đủ. Hãy thử lại.');
  return data;
}

async function inferenceBuffers(manifest, signal) {
  const total = manifest.model.parts.reduce((sum, part) => sum + part.bytes, 0);
  const model = new Uint8Array(total); let offset = 0;
  for (const part of manifest.model.parts) {
    const bytes = await bytesForAsset(manifest, part.path, signal);
    model.set(bytes, offset); offset += bytes.byteLength;
  }
  const wasm = new Uint8Array(await bytesForAsset(manifest, manifest.runtime.wasm, signal));
  checkAbort(signal);
  return { modelBytes: model.buffer, wasmBinary: wasm.buffer };
}

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./background-worker.js', import.meta.url), { type: 'module', name: 'Kitora Xóa nền' });
    worker.onmessage = event => {
      const data = event.data, task = pending;
      if (!task || data?.id !== task.id) return;
      if (data.type === 'progress') task.onProgress?.({ progress: data.progress, message: data.message });
      else if (data.type === 'result') { pending = null; task.resolve(data); }
      else if (data.type === 'error') stopWorker(new Error(data.message || 'Chưa xử lý được ảnh. Hãy thử lại.'));
    };
    worker.onerror = event => {
      event.preventDefault();
      stopWorker(new Error('Không khởi động được bộ xóa nền. Hãy tải lại trang và thử một ảnh nhỏ hơn.'));
    };
  }
  return worker;
}

export async function removeBackground(imageData, { onProgress, signal } = {}) {
  assertWorkingImage(imageData);
  const current = beginOperation(signal), internalSignal = current.controller.signal;
  const abort = () => { stopWorker(); clearMemory(); };
  internalSignal.addEventListener('abort', abort, { once: true });
  try {
    const manifest = await waitFor(getManifest(), internalSignal);
    const warm = worker && workerVersion === manifest.version;
    if (!warm) await prepareAssets({ signal: internalSignal, onProgress: event => progress(onProgress, event.progress * 0.55, event.message) });
    const buffers = warm ? {} : await inferenceBuffers(manifest, internalSignal);
    checkAbort(internalSignal);
    const activeWorker = getWorker(), id = ++serial;
    const data = new Uint8ClampedArray(imageData.data); // Never transfer the editor's original pixels.
    const result = await new Promise((resolve, reject) => {
      pending = { id, resolve, reject, onProgress };
      activeWorker.postMessage({ type: 'run', id, manifest, cacheName: cacheName(manifest), baseURL: DIST.href, ...buffers,
        image: { width: imageData.width, height: imageData.height, data: data.buffer } },
        [data.buffer, ...Object.values(buffers)]);
    });
    checkAbort(internalSignal);
    const mask = new Uint8ClampedArray(result.mask);
    if (mask.length !== imageData.width * imageData.height) throw new Error('Kích thước kết quả không khớp ảnh gốc.');
    workerVersion = manifest.version;
    memoryAssets.clear(); // The warm worker now owns the model; free duplicate RAM.
    progress(onProgress, 1, 'Đã xóa nền. Bạn có thể chỉnh thêm bằng cọ.');
    return { mask, width: imageData.width, height: imageData.height, modelName: manifest.modelName };
  } finally {
    internalSignal.removeEventListener('abort', abort);
    current.finish();
  }
}

export function cancelBackground() {
  operation?.controller.abort();
  stopWorker();
  clearMemory();
}
