import { assertWorkingImage, imageToTensor, normalizeMask, resizeMask } from './background-math.js';

let loadedVersion, session, runtime, busy = false;
const report = (id, progress, message) => self.postMessage({ type: 'progress', id, progress, message });

async function loadSession(message) {
  const { manifest, cacheName, baseURL, id } = message;
  if (session && loadedVersion === manifest.version) return;
  if (session) { await session.release(); session = null; }
  report(id, 0.58, 'Đang khởi động bộ AI trên thiết bị…');
  const module = await import(new URL(manifest.runtime.module, baseURL).href);
  runtime = module.default || module;
  runtime.env.wasm.numThreads = 1;
  runtime.env.wasm.proxy = false;
  runtime.env.wasm.wasmPaths = {
    mjs: new URL(manifest.runtime.mjs, baseURL).href,
    wasm: new URL(manifest.runtime.wasm, baseURL).href
  };
  if (message.wasmBinary) runtime.env.wasm.wasmBinary = new Uint8Array(message.wasmBinary);
  runtime.env.logLevel = 'error';
  const total = manifest.model.parts.reduce((sum, part) => sum + part.bytes, 0);
  let model;
  if (message.modelBytes) {
    model = new Uint8Array(message.modelBytes);
    if (model.length !== total) throw new Error('Bộ AI trong phiên này chưa đầy đủ. Hãy thử lại.');
  } else {
    const cache = await caches.open(cacheName);
    model = new Uint8Array(total); let offset = 0;
    for (const part of manifest.model.parts) {
      const response = await cache.match(new URL(part.path, baseURL).href);
      if (!response) throw new Error('Một phần bộ AI đã bị xóa khỏi trình duyệt. Kết nối mạng rồi thử lại.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length !== part.bytes) throw new Error('Bộ AI chưa đầy đủ. Hãy tải lại trang rồi thử lại.');
      model.set(bytes, offset); offset += bytes.length;
    }
  }
  session = await runtime.InferenceSession.create(model, {
    executionProviders: ['wasm'], graphOptimizationLevel: 'all',
    enableCpuMemArena: true, enableMemPattern: true, logSeverityLevel: 3
  });
  if (!session.inputNames.includes(manifest.model.inputName) || !session.outputNames.includes(manifest.model.outputName)) {
    await session.release(); session = null;
    throw new Error('Bộ AI và cấu hình chưa khớp. Hãy tải lại trang.');
  }
  loadedVersion = manifest.version;
}

self.onmessage = async event => {
  const message = event.data;
  if (message?.type !== 'run' || busy) return;
  const { id, manifest } = message;
  busy = true;
  let input, outputs;
  try {
    const image = { ...message.image, data: new Uint8ClampedArray(message.image.data) };
    assertWorkingImage(image);
    await loadSession(message);
    report(id, 0.70, 'AI đang tìm chủ thể và tách nền. Bạn có thể bấm Dừng…');
    const model = manifest.model;
    const pixels = imageToTensor(image, model.width, model.height, model.normalization);
    input = new runtime.Tensor('float32', pixels, [1, 3, model.height, model.width]);
    outputs = await session.run({ [model.inputName]: input }, [model.outputName]);
    const output = outputs[model.outputName];
    const dims = output?.dims || [];
    const height = Number(dims[dims.length - 2]), width = Number(dims[dims.length - 1]);
    if (dims.length !== 4 || dims[0] !== 1 || dims[1] !== 1 || output.data.length !== width * height) {
      throw new Error('Mô hình trả về kết quả chưa đúng định dạng.');
    }
    report(id, 0.94, 'Đang hoàn thiện đường viền…');
    const mask = resizeMask(normalizeMask(output.data, model.postprocess || 'minmax'), width, height, image.width, image.height);
    self.postMessage({ type: 'result', id, mask: mask.buffer }, [mask.buffer]);
  } catch (error) {
    const detail = String(error?.message || error);
    const known = /^(Ảnh|Kích thước|Mặt nạ|Mô hình|Bộ AI|Một phần|Thông số)/.test(detail);
    self.postMessage({ type: 'error', id, message: known ? detail :
      'Chưa chạy được bộ AI trên trình duyệt này. Hãy thử ảnh nhỏ hơn hoặc mở bằng Chrome/Edge phiên bản mới.' });
    console.error('Kitora background inference:', detail);
  } finally {
    input?.dispose?.();
    if (outputs) for (const output of Object.values(outputs)) output.dispose?.();
    busy = false;
  }
};
