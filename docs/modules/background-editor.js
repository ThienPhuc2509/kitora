import {removeBackground,getBackgroundStatus,prepareBackground,cancelBackground} from './background-engine.js';

const CSS_URL = new URL('./background-editor.css', import.meta.url).href;
const MAX_FILE = 20 * 1024 * 1024;
const MAX_SOURCE_PIXELS = 32_000_000;
const MAX_WORK_PIXELS = 4_000_000;
const MAX_EDGE = 2048;
const HISTORY_BUDGET = 24 * 1024 * 1024;
let instanceNumber = 0;

function ensureStyles() {
  if (document.querySelector('link[data-background-editor-style]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_URL;
  link.dataset.backgroundEditorStyle = '';
  document.head.append(link);
}

function safeBase(name) {
  return String(name || 'Kitora').replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 90) || 'Kitora';
}

function bytesLabel(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function validateFile(file) {
  if (!file || !file.size) throw new Error('Hãy chọn một ảnh có nội dung.');
  if (file.size > MAX_FILE) throw new Error('Ảnh tối đa 20 MB. Hãy giảm dung lượng trước khi chọn.');
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const png = head.length >= 8 && [137,80,78,71,13,10,26,10].every((v, i) => head[i] === v);
  const jpg = head[0] === 255 && head[1] === 216 && head[2] === 255;
  const webp = head.length >= 12 && String.fromCharCode(...head.slice(0, 4)) === 'RIFF' && String.fromCharCode(...head.slice(8, 12)) === 'WEBP';
  if (!png && !jpg && !webp) throw new Error('Công cụ nhận ảnh JPG, PNG hoặc WEBP. Hãy đổi định dạng ảnh trước.');
}

function blobFromCanvas(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Chưa tạo được ảnh PNG. Hãy thử lại.')), 'image/png'));
}

export async function mountBackgroundTool(id, host, context, initialFiles = []) {
  ensureStyles();
  const prefix = 'pk-bg-' + (++instanceNumber) + '-';
  host.classList.add('bg-editor');
  host.innerHTML = [
    '<div class="bg-intro"><div><p class="bg-kicker">MỘT ẢNH, NHIỀU CÁCH DÙNG</p><p class="bg-lead">Tách chủ thể khỏi nền. Chỉnh lại bằng cọ rồi lưu ảnh PNG của bạn.</p></div><span class="bg-local-badge">Xử lý trên thiết bị</span></div>',
    '<div class="bg-upload" data-drop><div><strong>Chọn ảnh cần xóa nền</strong><span>JPG, PNG, WEBP · tối đa 20 MB · một ảnh mỗi lượt</span></div><label class="button secondary bg-pick" for="' + prefix + 'file">Chọn ảnh<input id="' + prefix + 'file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Chọn ảnh để xóa nền"></label></div>',
    '<p class="bg-file-info" data-file-info hidden></p>',
    '<div class="bg-workspace">',
      '<section class="bg-preview-panel" aria-label="Xem trước ảnh">',
        '<div class="bg-preview-top"><strong data-preview-title>Ảnh của bạn</strong><div class="bg-segment" role="group" aria-label="Chế độ xem"><button type="button" data-view="original" aria-pressed="false" disabled>Ảnh gốc</button><button type="button" data-view="result" aria-pressed="true" disabled>Kết quả</button></div></div>',
        '<div class="bg-stage bg-checker" data-stage>',
          '<div class="bg-empty" data-empty><span class="bg-empty-art" aria-hidden="true"><span></span></span><strong>Giữ điều bạn muốn.</strong><p>Chọn ảnh hoặc thả ảnh vào đây để bắt đầu.</p></div>',
          '<canvas data-preview hidden tabindex="0" aria-label="Ảnh xem trước. Chọn cọ để chỉnh sửa; dùng phím mũi tên di chuyển cọ, phím cách để tô."></canvas>',
          '<span class="bg-brush-cursor" data-cursor hidden aria-hidden="true"></span>',
        '</div>',
        '<p class="bg-canvas-help" data-canvas-help>Ảnh được xử lý ngay trong trình duyệt.</p>',
      '</section>',
      '<aside class="bg-controls" aria-label="Tùy chỉnh ảnh tách nền">',
        '<div class="bg-control-block"><h3>Tách nền tự động</h3><button type="button" class="button primary bg-run" data-run disabled>Xóa nền AI</button><button type="button" class="button secondary bg-cancel" data-cancel hidden>Dừng xử lý</button></div>',
        '<fieldset class="bg-control-block" data-edit-fieldset disabled><legend>Chỉnh bằng cọ</legend><div class="bg-edit-modes" role="group" aria-label="Chế độ cọ"><button type="button" data-mode="view" aria-pressed="true">Xem</button><button type="button" data-mode="erase" aria-pressed="false">Xóa</button><button type="button" data-mode="restore" aria-pressed="false">Khôi phục</button></div><label class="bg-range-label" for="' + prefix + 'brush">Cỡ cọ <output data-brush-value>36 px</output></label><input id="' + prefix + 'brush" data-brush type="range" min="4" max="160" value="36" step="2"><div class="bg-history"><button type="button" data-undo disabled>Hoàn tác</button><button type="button" data-reset disabled>Về kết quả AI</button></div></fieldset>',
        '<fieldset class="bg-control-block" data-background-fieldset disabled><legend>Nền ảnh xuất</legend><label class="bg-sr-only" for="' + prefix + 'background">Chọn nền ảnh xuất</label><select id="' + prefix + 'background" data-background><option value="transparent">Trong suốt</option><option value="white">Nền trắng</option><option value="color">Màu tùy chọn</option></select><label class="bg-color-label" data-color-wrap hidden for="' + prefix + 'color"><span>Màu nền</span><input id="' + prefix + 'color" data-color type="color" value="#dbeafe" aria-label="Màu nền tùy chọn"></label><p class="bg-small">Nền caro chỉ giúp xem vùng trong suốt; không nằm trong ảnh tải về.</p></fieldset>',
        '<div class="bg-export"><button type="button" class="button primary" data-download disabled>Tải PNG</button><span data-output-size>Chưa có kết quả</span></div>',
      '</aside>',
    '</div>',
    '<div class="bg-job" data-job hidden><div><span data-job-message>Đang chuẩn bị…</span><span data-job-percent></span></div><progress data-progress max="1" value="0" aria-label="Tiến độ xử lý"></progress></div>',
    '<p class="bg-status" data-status role="status" aria-live="polite">Chọn ảnh, sau đó bấm Xóa nền AI.</p>',
    '<div class="bg-model"><div><strong data-model-state>Đang kiểm tra bộ AI…</strong><p data-model-note>Lần đầu sử dụng, trình duyệt tải bộ xử lý AI. Ảnh của bạn không được gửi đi.</p></div><button type="button" class="button secondary" data-prepare>Lưu bộ AI để dùng offline</button></div>',
  ].join('');

  const q = selector => host.querySelector(selector);
  const fileInput = q('input[type=file]');
  const preview = q('[data-preview]');
  const previewContext = preview.getContext('2d');
  const stage = q('[data-stage]');
  const cursor = q('[data-cursor]');
  const runButton = q('[data-run]');
  const cancelButton = q('[data-cancel]');
  const prepareButton = q('[data-prepare]');
  const downloadButton = q('[data-download]');
  const undoButton = q('[data-undo]');
  const resetButton = q('[data-reset]');
  const brushInput = q('[data-brush]');
  const backgroundSelect = q('[data-background]');
  const colorInput = q('[data-color]');
  const listeners = [];
  let closed = false;
  let generation = 0;
  let operation = 0;
  let busy = '';
  let controller = null;
  let file = null;
  let sourceCanvas = null;
  let sourcePixels = null;
  let resultCanvas = null;
  let resultPixels = null;
  let mask = null;
  let aiMask = null;
  let history = [];
  let edited = false;
  let mode = 'view';
  let view = 'result';
  let modelReady = false;
  let modelSessionReady = false;
  let modelStorageLimited = false;
  let modelStatusSerial = 0;
  let animationFrame = 0;
  let drawing = null;
  let keyboardPoint = null;
  let pendingImage = null;
  let pendingUrl = null;

  const listen = (target, type, callback, options) => {
    target.addEventListener(type, callback, options);
    listeners.push(() => target.removeEventListener(type, callback, options));
  };
  const status = (message, error = false) => {
    if (closed) return;
    q('[data-status]').textContent = message;
    q('[data-status]').classList.toggle('bg-error', error);
  };
  const setJob = (event = {}) => {
    if (closed) return;
    q('[data-job]').hidden = false;
    q('[data-job-message]').textContent = event.message || 'Đang xử lý…';
    const progress = Number(event.progress);
    if (Number.isFinite(progress)) {
      q('[data-progress]').value = Math.max(0, Math.min(1, progress));
      q('[data-job-percent]').textContent = Math.round(Math.max(0, Math.min(1, progress)) * 100) + '%';
    } else {
      q('[data-progress]').removeAttribute('value');
      q('[data-job-percent]').textContent = '';
    }
  };
  function syncControls() {
    if (closed) return;
    const hasResult = !!mask;
    runButton.disabled = !sourcePixels || !!busy;
    runButton.textContent = hasResult ? 'Xóa nền lại bằng AI' : 'Xóa nền AI';
    cancelButton.hidden = !['run', 'prepare'].includes(busy);
    downloadButton.disabled = !hasResult || !!busy;
    downloadButton.textContent = busy === 'export' ? 'Đang tạo PNG…' : 'Tải PNG';
    prepareButton.disabled = !!busy || modelReady;
    prepareButton.textContent = modelReady ? 'Đã lưu bộ AI' : modelSessionReady ? 'Thử lưu bộ AI để dùng offline' : 'Lưu bộ AI để dùng offline';
    q('[data-edit-fieldset]').disabled = !hasResult || !!busy;
    q('[data-background-fieldset]').disabled = !hasResult || !!busy;
    undoButton.disabled = !history.length || !!busy;
    resetButton.disabled = !edited || !!busy;
    host.querySelectorAll('[data-view]').forEach(button => {
      button.disabled = !sourcePixels || !!busy || (button.dataset.view === 'result' && !hasResult);
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
    });
    host.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    preview.dataset.editing = hasResult && view === 'result' && mode !== 'view' && !busy ? 'true' : 'false';
    q('[data-color-wrap]').hidden = backgroundSelect.value !== 'color';
    q('[data-output-size]').textContent = hasResult ? sourceCanvas.width + ' × ' + sourceCanvas.height + ' px · PNG' : 'Chưa có kết quả';
    q('[data-preview-title]').textContent = !sourcePixels ? 'Ảnh của bạn' : view === 'original' ? 'Ảnh gốc' : 'Kết quả tách nền';
    q('[data-canvas-help]').textContent = !hasResult ? 'Ảnh được xử lý ngay trong trình duyệt.' : mode === 'view' || view === 'original' ? 'Chọn Xóa hoặc Khôi phục để chỉnh lại những vùng bạn muốn.' : 'Kéo cọ trên ảnh để ' + (mode === 'erase' ? 'xóa vùng còn sót.' : 'khôi phục vùng bị xóa.') + ' Phím mũi tên di chuyển cọ; phím cách để tô.';
    if (preview.dataset.editing !== 'true') cursor.hidden = true;
  }
  function releaseImages() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    pendingUrl = null;
    if (pendingImage) pendingImage.src = '';
    pendingImage = null;
    [sourceCanvas, resultCanvas].forEach(canvas => { if (canvas) { canvas.width = 1; canvas.height = 1; } });
    sourceCanvas = resultCanvas = sourcePixels = resultPixels = mask = aiMask = null;
    history = [];
    drawing = keyboardPoint = null;
    edited = false;
    preview.width = preview.height = 1;
    preview.hidden = true;
    q('[data-empty]').hidden = false;
    q('[data-file-info]').hidden = true;
    cursor.hidden = true;
  }
  function stopOperation(showMessage = true) {
    const stopped = ['run', 'prepare'].includes(busy);
    ++operation;
    controller?.abort();
    controller = null;
    if (stopped) {
      cancelBackground();
      refreshModelStatus();
    }
    busy = '';
    q('[data-job]').hidden = true;
    if (showMessage && stopped) status('Đã dừng. Bạn có thể thử lại hoặc chọn ảnh khác.');
    syncControls();
  }
  function render() {
    animationFrame = 0;
    if (closed || !sourceCanvas) return;
    if (preview.width !== sourceCanvas.width || preview.height !== sourceCanvas.height) {
      preview.width = sourceCanvas.width;
      preview.height = sourceCanvas.height;
    }
    previewContext.clearRect(0, 0, preview.width, preview.height);
    if (view === 'original' || !mask) previewContext.drawImage(sourceCanvas, 0, 0);
    else {
      resultCanvas.getContext('2d').putImageData(resultPixels, 0, 0);
      if (backgroundSelect.value !== 'transparent') {
        previewContext.fillStyle = backgroundSelect.value === 'white' ? '#ffffff' : colorInput.value;
        previewContext.fillRect(0, 0, preview.width, preview.height);
      }
      previewContext.drawImage(resultCanvas, 0, 0);
    }
  }
  function scheduleRender() {
    if (!animationFrame) animationFrame = requestAnimationFrame(render);
  }
  function updateAlpha() {
    if (!mask || !sourcePixels) return;
    for (let i = 0; i < mask.length; i++) resultPixels.data[i * 4 + 3] = Math.round(sourcePixels.data[i * 4 + 3] * mask[i] / 255);
    scheduleRender();
  }
  function saveHistory() {
    if (!mask) return;
    const limit = Math.max(1, Math.min(10, Math.floor(HISTORY_BUDGET / mask.length)));
    history.push({mask: mask.slice(), edited});
    while (history.length > limit) history.shift();
  }
  function pointFromEvent(event) {
    const rect = preview.getBoundingClientRect();
    return {x: (event.clientX - rect.left) * preview.width / rect.width, y: (event.clientY - rect.top) * preview.height / rect.height};
  }
  function moveCursor(point) {
    if (!point || preview.dataset.editing !== 'true') { cursor.hidden = true; return; }
    const rect = preview.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    cursor.style.width = cursor.style.height = brushInput.value + 'px';
    cursor.style.left = (rect.left - stageRect.left + point.x / preview.width * rect.width) + 'px';
    cursor.style.top = (rect.top - stageRect.top + point.y / preview.height * rect.height) + 'px';
    cursor.classList.toggle('bg-cursor-restore', mode === 'restore');
    cursor.hidden = false;
  }
  function stamp(point) {
    const rect = preview.getBoundingClientRect();
    const radius = Number(brushInput.value) * preview.width / rect.width / 2;
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;
    const x0 = Math.max(0, Math.floor(point.x - radius));
    const x1 = Math.min(width - 1, Math.ceil(point.x + radius));
    const y0 = Math.max(0, Math.floor(point.y - radius));
    const y1 = Math.min(height - 1, Math.ceil(point.y + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + .5 - point.x;
        const dy = y + .5 - point.y;
        const squaredDistance = (dx * dx + dy * dy) / (radius * radius);
        if (squaredDistance >= 1) continue;
        const strength = squaredDistance <= .6724 ? 1 : (1 - Math.sqrt(squaredDistance)) / .18;
        const index = y * width + x;
        mask[index] = Math.round(mode === 'erase' ? mask[index] * (1 - strength) : mask[index] + (255 - mask[index]) * strength);
        resultPixels.data[index * 4 + 3] = Math.round(sourcePixels.data[index * 4 + 3] * mask[index] / 255);
      }
    }
    edited = true;
  }
  function stroke(from, to) {
    const rect = preview.getBoundingClientRect();
    const step = Math.max(1, Number(brushInput.value) * preview.width / rect.width / 5);
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / step));
    for (let i = 1; i <= steps; i++) stamp({x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps});
    scheduleRender();
  }
  function applyModelStatus(info) {
    modelReady = info.ready === true;
    modelSessionReady = info.sessionReady === true;
    modelStorageLimited = info.storageLimited === true;
    let title;
    let note;
    if (modelReady) {
      title = 'Bộ AI đã lưu đủ để dùng offline';
      note = 'Bạn có thể dùng lại bộ xử lý đã lưu. Trình duyệt có thể xóa bộ nhớ đệm khi thiếu dung lượng.';
    } else if (modelSessionReady) {
      title = 'Dùng được trong phiên này; chưa lưu đủ để dùng offline.';
      note = modelStorageLimited ? 'Bộ nhớ trình duyệt không đủ để lưu toàn bộ bộ AI. Bạn vẫn có thể xóa nền khi trang đang mở.' : 'Bộ AI đã tải cho phiên hiện tại. Giữ trang đang mở để tiếp tục xử lý; lần mở sau có thể cần tải lại.';
    } else {
      title = info.cachedBytes ? 'Bộ AI chưa lưu đủ để dùng offline' : 'Bộ AI tải khi bạn sử dụng lần đầu';
      const total = info.bytes ? bytesLabel(info.bytes) : '';
      note = info.cachedBytes ? 'Đã lưu ' + bytesLabel(info.cachedBytes) + (total ? ' / ' + total : '') + '. ' : 'Trình duyệt sẽ tải ' + (total ? 'khoảng ' + total + ' dữ liệu AI. ' : 'dữ liệu AI. ');
      if (modelStorageLimited) note += 'Bộ nhớ lưu trữ đang hạn chế; bộ AI có thể được tải để dùng trong phiên hiện tại. ';
      note += 'Ảnh của bạn không được gửi đi.';
    }
    q('[data-model-state]').textContent = title;
    q('[data-model-note]').textContent = note;
    syncControls();
  }
  async function refreshModelStatus(fallbackInfo = null) {
    const request = ++modelStatusSerial;
    try {
      const info = await getBackgroundStatus();
      if (closed || request !== modelStatusSerial) return;
      applyModelStatus(info);
      return info;
    } catch {
      if (closed || request !== modelStatusSerial) return;
      if (fallbackInfo && typeof fallbackInfo.ready === 'boolean') {
        applyModelStatus(fallbackInfo);
        return fallbackInfo;
      }
      modelReady = false;
      modelSessionReady = false;
      modelStorageLimited = false;
      q('[data-model-state]').textContent = 'Bộ AI sẽ được kiểm tra khi sử dụng';
      q('[data-model-note]').textContent = 'Lần đầu cần kết nối mạng để tải bộ xử lý. Ảnh được xử lý trên thiết bị.';
      syncControls();
    }
  }
  async function selectFile(selected) {
    if (closed || !selected) return;
    stopOperation(false);
    const current = ++generation;
    releaseImages();
    file = null;
    busy = 'decode';
    mode = 'view';
    view = 'original';
    syncControls();
    status('Đang mở ảnh…');
    let objectUrl = null;
    let image = null;
    try {
      await validateFile(selected);
      if (closed || current !== generation) return;
      objectUrl = URL.createObjectURL(selected);
      image = new Image();
      pendingImage = image;
      pendingUrl = objectUrl;
      image.src = objectUrl;
      await image.decode();
      if (closed || current !== generation) return;
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      if (!width || !height || width * height > MAX_SOURCE_PIXELS) throw new Error('Ảnh tối đa 32 megapixel. Hãy giảm kích thước ảnh trước.');
      const scale = Math.min(1, MAX_EDGE / Math.max(width, height), Math.sqrt(MAX_WORK_PIXELS / (width * height)));
      const workWidth = Math.max(1, Math.floor(width * scale));
      const workHeight = Math.max(1, Math.floor(height * scale));
      sourceCanvas = makeCanvas(workWidth, workHeight);
      sourceCanvas.getContext('2d', {willReadFrequently: true}).drawImage(image, 0, 0, workWidth, workHeight);
      sourcePixels = sourceCanvas.getContext('2d').getImageData(0, 0, workWidth, workHeight);
      file = selected;
      resultCanvas = makeCanvas(workWidth, workHeight);
      q('[data-file-info]').textContent = selected.name + ' · ' + width + ' × ' + height + ' px · ' + bytesLabel(selected.size) + (scale < 1 ? ' · Ảnh làm việc và ảnh xuất: ' + workWidth + ' × ' + workHeight + ' px để giảm bộ nhớ.' : '');
      q('[data-file-info]').hidden = false;
      q('[data-empty]').hidden = true;
      preview.hidden = false;
      keyboardPoint = {x: workWidth / 2, y: workHeight / 2};
      render();
      status('Ảnh đã sẵn sàng. Bấm Xóa nền AI để bắt đầu.');
    } catch (error) {
      if (!closed && current === generation) {
        releaseImages();
        status(error.name === 'EncodingError' ? 'Không đọc được ảnh này. Hãy thử lưu lại ảnh thành JPG, PNG hoặc WEBP.' : error.message || 'Không mở được ảnh. Hãy thử một ảnh JPG, PNG hoặc WEBP khác.', true);
      }
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (pendingUrl === objectUrl) { pendingUrl = null; pendingImage = null; }
      if (image) image.src = '';
      if (!closed && current === generation) { busy = ''; syncControls(); }
    }
  }
  function normalizeMask(result) {
    const width = Number(result.width);
    const height = Number(result.height);
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 16_777_216 || !result.mask || result.mask.length !== width * height) throw new Error('Bộ AI trả về mặt nạ chưa hợp lệ. Hãy thử lại.');
    if (width === sourceCanvas.width && height === sourceCanvas.height) return new Uint8ClampedArray(result.mask);
    const small = makeCanvas(width, height);
    const data = small.getContext('2d').createImageData(width, height);
    for (let i = 0; i < result.mask.length; i++) {
      data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = result.mask[i];
      data.data[i * 4 + 3] = 255;
    }
    small.getContext('2d').putImageData(data, 0, 0);
    const large = makeCanvas(sourceCanvas.width, sourceCanvas.height);
    large.getContext('2d').drawImage(small, 0, 0, large.width, large.height);
    const rgba = large.getContext('2d').getImageData(0, 0, large.width, large.height).data;
    const alpha = new Uint8ClampedArray(large.width * large.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4];
    small.width = small.height = large.width = large.height = 1;
    return alpha;
  }
  async function runAI() {
    if (closed || busy || !sourcePixels) return;
    const task = ++operation;
    ++modelStatusSerial;
    const current = generation;
    controller = new AbortController();
    busy = 'run';
    drawing = null;
    syncControls();
    status('Đang xóa nền. Bạn có thể dừng tác vụ bất cứ lúc nào.');
    setJob({progress: 0, message: 'Đang chuẩn bị bộ AI…'});
    try {
      const imageData = new ImageData(new Uint8ClampedArray(sourcePixels.data), sourceCanvas.width, sourceCanvas.height);
      const result = await removeBackground(imageData, {signal: controller.signal, onProgress: event => { if (!closed && task === operation && current === generation) setJob(event); }});
      if (closed || task !== operation || current !== generation) return;
      mask = normalizeMask(result);
      aiMask = mask.slice();
      resultPixels = new ImageData(new Uint8ClampedArray(sourcePixels.data), sourceCanvas.width, sourceCanvas.height);
      history = [];
      edited = false;
      mode = 'view';
      view = 'result';
      updateAlpha();
      status('Đã xóa nền. Kiểm tra kết quả, dùng cọ để chỉnh nếu cần rồi tải PNG.');
      q('[data-job]').hidden = true;
      refreshModelStatus();
    } catch (error) {
      if (!closed && task === operation && current === generation) {
        status(error.name === 'AbortError' ? 'Đã dừng xử lý.' : error.message || 'Chưa xử lý được ảnh. Hãy thử lại.', error.name !== 'AbortError');
        q('[data-job]').hidden = true;
      }
    } finally {
      if (!closed && task === operation) { busy = ''; controller = null; syncControls(); }
    }
  }
  async function prepareAI() {
    if (closed || busy || modelReady) return;
    const task = ++operation;
    ++modelStatusSerial;
    controller = new AbortController();
    busy = 'prepare';
    syncControls();
    status('Đang lưu bộ AI vào trình duyệt.');
    setJob({progress: 0, message: 'Đang chuẩn bị tải…'});
    try {
      const prepared = await prepareBackground({signal: controller.signal, onProgress: event => { if (!closed && task === operation) setJob(event); }});
      if (closed || task !== operation) return;
      ++modelStatusSerial;
      if (prepared && typeof prepared.ready === 'boolean') applyModelStatus(prepared);
      await refreshModelStatus(prepared);
      if (closed || task !== operation) return;
      status(modelReady ? 'Đã lưu đủ bộ AI. Bạn có thể chọn ảnh để xóa nền.' : modelSessionReady ? 'Dùng được trong phiên này; chưa lưu đủ để dùng offline.' : 'Chưa xác nhận đủ bộ AI. Bạn có thể bấm Xóa nền AI để thử tải và xử lý.');
    } catch (error) {
      if (!closed && task === operation) status(error.name === 'AbortError' ? 'Đã dừng tải bộ AI.' : error.message || 'Chưa tải được bộ AI. Kiểm tra kết nối rồi thử lại.', error.name !== 'AbortError');
    } finally {
      if (!closed && task === operation) { busy = ''; controller = null; q('[data-job]').hidden = true; syncControls(); }
    }
  }
  async function download() {
    if (closed || busy || !mask) return;
    const current = generation;
    const task = ++operation;
    const selectedName = file.name;
    busy = 'export';
    syncControls();
    const exported = makeCanvas(sourceCanvas.width, sourceCanvas.height);
    try {
      const ctx = exported.getContext('2d');
      resultCanvas.getContext('2d').putImageData(resultPixels, 0, 0);
      if (backgroundSelect.value !== 'transparent') {
        ctx.fillStyle = backgroundSelect.value === 'white' ? '#ffffff' : colorInput.value;
        ctx.fillRect(0, 0, exported.width, exported.height);
      }
      ctx.drawImage(resultCanvas, 0, 0);
      const blob = await blobFromCanvas(exported);
      if (closed || current !== generation || task !== operation) return;
      context.download(blob, safeBase(selectedName) + '-xoa-nen.png');
      status('Đã tạo ảnh PNG. Kiểm tra mục tải xuống của trình duyệt.');
    } catch (error) {
      if (!closed && current === generation && task === operation) status(error.message || 'Chưa xuất được ảnh. Hãy thử lại.', true);
    } finally {
      exported.width = exported.height = 1;
      if (!closed && task === operation) { busy = ''; syncControls(); }
    }
  }

  listen(fileInput, 'change', event => { const selected = event.target.files?.[0]; event.target.value = ''; if (selected) selectFile(selected); });
  for (const drop of [q('[data-drop]'), stage]) {
    listen(drop, 'dragover', event => { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'; drop.classList.add('bg-dragging'); });
    listen(drop, 'dragleave', event => { if (!(event.relatedTarget instanceof Node) || !drop.contains(event.relatedTarget)) drop.classList.remove('bg-dragging'); });
    listen(drop, 'drop', event => { event.preventDefault(); drop.classList.remove('bg-dragging'); const files = [...(event.dataTransfer?.files || [])]; if (files.length !== 1) { status('Chọn một ảnh mỗi lượt để xử lý và chỉnh sửa.', true); return; } selectFile(files[0]); });
  }
  listen(runButton, 'click', runAI);
  listen(cancelButton, 'click', () => stopOperation(true));
  listen(prepareButton, 'click', prepareAI);
  listen(downloadButton, 'click', download);
  host.querySelectorAll('[data-view]').forEach(button => listen(button, 'click', () => { view = button.dataset.view; drawing = null; syncControls(); scheduleRender(); }));
  host.querySelectorAll('[data-mode]').forEach(button => listen(button, 'click', () => { mode = button.dataset.mode; view = 'result'; syncControls(); scheduleRender(); }));
  listen(brushInput, 'input', () => { q('[data-brush-value]').textContent = brushInput.value + ' px'; moveCursor(keyboardPoint); });
  listen(backgroundSelect, 'change', () => { view = 'result'; syncControls(); scheduleRender(); });
  listen(colorInput, 'input', () => { view = 'result'; syncControls(); scheduleRender(); });
  listen(undoButton, 'click', () => {
    if (!history.length || busy) return;
    const previous = history.pop();
    mask = previous.mask;
    edited = previous.edited;
    view = 'result';
    updateAlpha();
    syncControls();
  });
  listen(resetButton, 'click', () => {
    if (!aiMask || !edited || busy) return;
    saveHistory();
    mask = aiMask.slice();
    edited = false;
    view = 'result';
    updateAlpha();
    syncControls();
    status('Đã trở về kết quả tách nền ban đầu của AI.');
  });
  listen(preview, 'pointerdown', event => {
    if (preview.dataset.editing !== 'true' || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    preview.focus({preventScroll: true});
    const point = pointFromEvent(event);
    saveHistory();
    drawing = {id: event.pointerId, point};
    keyboardPoint = point;
    preview.setPointerCapture(event.pointerId);
    stamp(point);
    scheduleRender();
    moveCursor(point);
    syncControls();
  });
  listen(preview, 'pointermove', event => {
    if (preview.dataset.editing !== 'true') return;
    const point = pointFromEvent(event);
    keyboardPoint = point;
    moveCursor(point);
    if (!drawing || drawing.id !== event.pointerId) return;
    event.preventDefault();
    stroke(drawing.point, point);
    drawing.point = point;
  });
  const endStroke = event => {
    if (!drawing || drawing.id !== event.pointerId) return;
    drawing = null;
    if (preview.hasPointerCapture(event.pointerId)) preview.releasePointerCapture(event.pointerId);
    syncControls();
  };
  listen(preview, 'pointerup', endStroke);
  listen(preview, 'pointercancel', endStroke);
  listen(preview, 'lostpointercapture', () => { drawing = null; });
  listen(preview, 'pointerleave', () => { if (!drawing) cursor.hidden = true; });
  listen(preview, 'blur', () => { cursor.hidden = true; });
  listen(preview, 'keydown', event => {
    if (preview.dataset.editing !== 'true') return;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(event.key)) return;
    event.preventDefault();
    const point = keyboardPoint || {x: preview.width / 2, y: preview.height / 2};
    const step = (event.shiftKey ? 20 : 4) * preview.width / preview.getBoundingClientRect().width;
    if (event.key === 'ArrowLeft') point.x -= step;
    if (event.key === 'ArrowRight') point.x += step;
    if (event.key === 'ArrowUp') point.y -= step;
    if (event.key === 'ArrowDown') point.y += step;
    point.x = Math.max(0, Math.min(preview.width - 1, point.x));
    point.y = Math.max(0, Math.min(preview.height - 1, point.y));
    keyboardPoint = point;
    if (event.key === ' ') { if (!event.repeat) saveHistory(); stamp(point); scheduleRender(); syncControls(); }
    moveCursor(point);
  });
  syncControls();
  refreshModelStatus();
  if (initialFiles.length) selectFile(initialFiles[0]);

  return () => {
    if (closed) return;
    closed = true;
    ++modelStatusSerial;
    ++generation;
    ++operation;
    controller?.abort();
    cancelBackground();
    listeners.forEach(remove => remove());
    releaseImages();
    host.classList.remove('bg-editor');
  };
}
