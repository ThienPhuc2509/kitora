// The inference mask stays separate from source alpha. The editor multiplies
// them when compositing so an already transparent input is never made opaque.
export function assertWorkingImage(image) {
  const { width, height, data } = image || {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 2048 || height > 2048 || width * height > 4_194_304 ||
      !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * 4) {
    throw new Error('Ảnh xử lý chưa hợp lệ. Hãy chọn lại ảnh có kích thước tối đa 2048 px mỗi cạnh.');
  }
}

function checkSize(width, height, limit = 4096) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > limit || height > limit) {
    throw new Error('Kích thước bộ nhận dạng chưa hợp lệ.');
  }
}

// Pixel-center bilinear resize, RGB channel-first. Composite transparent
// source pixels on white only for inference; the original remains untouched.
export function imageToTensor(image, targetWidth, targetHeight, normalization = {}) {
  assertWorkingImage(image);
  checkSize(targetWidth, targetHeight, 2048);
  const { width, height, data } = image;
  const scale = normalization.scale ?? 1 / 255;
  const mean = normalization.mean || [0.5, 0.5, 0.5];
  const std = normalization.std || [1, 1, 1];
  if (!Number.isFinite(scale) || mean.length !== 3 || std.length !== 3 ||
      !mean.every(Number.isFinite) || !std.every(v => Number.isFinite(v) && v > 0)) {
    throw new Error('Thông số chuẩn hóa của mô hình chưa hợp lệ.');
  }
  const plane = targetWidth * targetHeight;
  const result = new Float32Array(plane * 3);
  const sx = width / targetWidth, sy = height / targetHeight;
  for (let y = 0; y < targetHeight; y++) {
    const sourceY = Math.max(0, Math.min(height - 1, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(sourceY), y1 = Math.min(height - 1, y0 + 1), fy = sourceY - y0;
    for (let x = 0; x < targetWidth; x++) {
      const sourceX = Math.max(0, Math.min(width - 1, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(sourceX), x1 = Math.min(width - 1, x0 + 1), fx = sourceX - x0;
      const p00 = (y0 * width + x0) * 4, p10 = (y0 * width + x1) * 4;
      const p01 = (y1 * width + x0) * 4, p11 = (y1 * width + x1) * 4;
      const a00 = data[p00 + 3] / 255, a10 = data[p10 + 3] / 255;
      const a01 = data[p01 + 3] / 255, a11 = data[p11 + 3] / 255;
      const pixel = y * targetWidth + x;
      for (let channel = 0; channel < 3; channel++) {
        const p0 = (data[p00 + channel] * a00 + 255 * (1 - a00)) * (1 - fx) +
          (data[p10 + channel] * a10 + 255 * (1 - a10)) * fx;
        const p1 = (data[p01 + channel] * a01 + 255 * (1 - a01)) * (1 - fx) +
          (data[p11 + channel] * a11 + 255 * (1 - a11)) * fx;
        result[channel * plane + pixel] = ((p0 * (1 - fy) + p1 * fy) * scale - mean[channel]) / std[channel];
      }
    }
  }
  return result;
}

// ISNet's reference postprocessing uses per-image min/max normalization.
// Constant predictions retain their probability rather than dividing by zero.
export function normalizeMask(values, mode = 'minmax') {
  if (!values?.length || values.length > 16_777_216) throw new Error('Mặt nạ AI chưa hợp lệ.');
  let min = Infinity, max = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new Error('Mô hình trả về mặt nạ không hợp lệ. Hãy thử lại với ảnh nhỏ hơn.');
    min = Math.min(min, value); max = Math.max(max, value);
  }
  const result = new Float32Array(values.length), range = max - min;
  for (let i = 0; i < values.length; i++) {
    const value = mode === 'minmax' && range > 1e-6 ? (values[i] - min) / range : values[i];
    result[i] = Math.max(0, Math.min(1, value));
  }
  return result;
}

export function resizeMask(values, sourceWidth, sourceHeight, width, height) {
  checkSize(sourceWidth, sourceHeight); checkSize(width, height, 2048);
  if (values.length !== sourceWidth * sourceHeight) throw new Error('Kích thước mặt nạ AI không khớp.');
  const result = new Uint8ClampedArray(width * height);
  const sx = sourceWidth / width, sy = sourceHeight / height;
  for (let y = 0; y < height; y++) {
    const py = Math.max(0, Math.min(sourceHeight - 1, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(py), y1 = Math.min(sourceHeight - 1, y0 + 1), fy = py - y0;
    for (let x = 0; x < width; x++) {
      const px = Math.max(0, Math.min(sourceWidth - 1, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(px), x1 = Math.min(sourceWidth - 1, x0 + 1), fx = px - x0;
      const top = values[y0 * sourceWidth + x0] * (1 - fx) + values[y0 * sourceWidth + x1] * fx;
      const bottom = values[y1 * sourceWidth + x0] * (1 - fx) + values[y1 * sourceWidth + x1] * fx;
      result[y * width + x] = (top * (1 - fy) + bottom * fy) * 255;
    }
  }
  return result;
}
