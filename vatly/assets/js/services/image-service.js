import { IMAGE_LIMITS } from '../core/constants.js';
import { generateId } from '../core/utils.js';

export function validateImageFile(file) {
  if (!file) throw new Error('Tệp ảnh không hợp lệ.');
  if (!IMAGE_LIMITS.ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.');
  }
  if (file.size > IMAGE_LIMITS.MAX_FILE_SIZE_BYTES) {
    throw new Error(`Ảnh "${file.name}" vượt quá giới hạn 4 MB.`);
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Không đọc được tệp "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không giải mã được định dạng ảnh.'));
    img.src = dataUrl;
  });
}

/**
 * Nén và đổi kích thước ảnh nếu cần để tiết kiệm dung lượng IndexedDB & payload Gemini.
 */
export async function processEssayImage(file) {
  validateImageFile(file);
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let { width, height } = img;
  const maxDim = IMAGE_LIMITS.MAX_DIMENSION;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);

  const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const quality = outputMime === 'image/jpeg' ? IMAGE_LIMITS.JPEG_QUALITY : undefined;
  const compressedDataUrl = canvas.toDataURL(outputMime, quality);
  const base64Data = compressedDataUrl.split(',')[1] || '';

  return {
    id: generateId('img'),
    name: file.name,
    mimeType: outputMime,
    dataUrl: compressedDataUrl,
    base64: base64Data,
    width,
    height,
    sizeBytes: Math.round((base64Data.length * 3) / 4),
  };
}
