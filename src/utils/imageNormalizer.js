const DEFAULT_MAX_DIMENSION = 1024;
const DEFAULT_QUALITY = 0.85;
const DEFAULT_TARGET_MAX_BYTES = 300 * 1024;
const FALLBACK_QUALITY_STEPS = [0.72, 0.6, 0.48, 0.36];

/**
 * Decodes a File or Blob using an HTMLImageElement + Object URL fallback.
 * @param {Blob} fileOrBlob
 * @returns {Promise<HTMLImageElement>}
 */
function loadImageElement(fileOrBlob) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      reject(new Error('This browser cannot decode images. Please try a modern browser.'));
      return;
    }

    const objectUrl = URL.createObjectURL(fileOrBlob);
    const img = new Image();

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(objectUrl);
    };

    img.onload = () => {
      cleanup();
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error('Could not read image dimensions. Please choose another photo.'));
        return;
      }
      resolve(img);
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Could not decode this file as an image. Please upload a valid JPG, PNG, or WebP photo.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Decodes an image Blob/File via createImageBitmap with HTMLImageElement fallback.
 * @param {Blob} fileOrBlob
 * @returns {Promise<{ source: ImageBitmap | HTMLImageElement, width: number, height: number, release: () => void }>}
 */
async function decodeImageSource(fileOrBlob) {
  if (typeof globalThis.createImageBitmap === 'function') {
    try {
      const bitmap = await globalThis.createImageBitmap(fileOrBlob);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => {
            if (typeof bitmap.close === 'function') {
              bitmap.close();
            }
          },
        };
      }
      if (typeof bitmap.close === 'function') {
        bitmap.close();
      }
    } catch {
      // Fall back to HTMLImageElement for formats or browsers where createImageBitmap rejects.
    }
  }

  const img = await loadImageElement(fileOrBlob);
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => {},
  };
}

/**
 * Computes exact decoded byte size from a base64 string.
 * @param {string} base64Data
 * @returns {number}
 */
function getBase64ByteSize(base64Data) {
  const padding = base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64Data.length * 3) / 4) - padding);
}

/**
 * Encodes a canvas to JPEG data URL and extracts raw base64 + byte size.
 * @param {HTMLCanvasElement} canvas
 * @param {number} quality
 * @returns {{ previewDataUrl: string, base64Data: string, byteSize: number }}
 */
function encodeCanvasAsJpeg(canvas, quality) {
  const previewDataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIndex = previewDataUrl.indexOf(',');
  if (!previewDataUrl.startsWith('data:image/jpeg;base64,') || commaIndex === -1) {
    throw new Error('Failed to encode the image as JPEG. Please try another photo.');
  }
  const base64Data = previewDataUrl.slice(commaIndex + 1);
  return {
    previewDataUrl,
    base64Data,
    byteSize: getBase64ByteSize(base64Data),
  };
}

/**
 * Normalizes any browser-decodable image File or Blob into a bounded JPEG payload.
 *
 * Scales proportionally so Math.max(width, height) <= maxDimension, composites
 * onto a solid white background for transparent PNG/WebP files, and steps JPEG
 * quality down cleanly when needed to stay under targetMaxBytes.
 *
 * @param {File | Blob} fileOrBlob
 * @param {Object} [options]
 * @param {number} [options.maxDimension=1024]
 * @param {number} [options.quality=0.85]
 * @param {number} [options.targetMaxBytes=307200]
 * @returns {Promise<{
 *   base64Data: string,
 *   mimeType: 'image/jpeg',
 *   previewDataUrl: string,
 *   width: number,
 *   height: number,
 *   byteSize: number,
 *   originalBytes: number
 * }>}
 */
export async function normalizeImageToJpeg(fileOrBlob, options = {}) {
  if (!fileOrBlob || typeof fileOrBlob !== 'object' || typeof fileOrBlob.size !== 'number') {
    throw new Error('Please select an image file to scan.');
  }

  if (fileOrBlob.type && !fileOrBlob.type.startsWith('image/')) {
    throw new Error('Unsupported file format. Please choose a JPG, PNG, or WebP photo.');
  }

  if (typeof document === 'undefined') {
    throw new Error('Image normalization requires a browser environment.');
  }

  const maxDimension =
    Number.isFinite(options.maxDimension) && options.maxDimension > 0
      ? Math.floor(options.maxDimension)
      : DEFAULT_MAX_DIMENSION;

  const initialQuality =
    Number.isFinite(options.quality) && options.quality > 0 && options.quality <= 1
      ? options.quality
      : DEFAULT_QUALITY;

  const targetMaxBytes =
    Number.isFinite(options.targetMaxBytes) && options.targetMaxBytes > 0
      ? Math.floor(options.targetMaxBytes)
      : DEFAULT_TARGET_MAX_BYTES;

  const originalBytes = fileOrBlob.size;

  const decoded = await decodeImageSource(fileOrBlob);

  try {
    const scale = Math.min(1, maxDimension / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not prepare the image canvas in this browser.');
    }

    // Paint an opaque white backdrop so transparent PNG/WebP images convert cleanly to JPEG.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(decoded.source, 0, 0, width, height);

    let encoded = encodeCanvasAsJpeg(canvas, initialQuality);

    if (encoded.byteSize > targetMaxBytes) {
      let lastQuality = initialQuality;
      for (const stepQuality of FALLBACK_QUALITY_STEPS) {
        if (stepQuality >= lastQuality) continue;
        encoded = encodeCanvasAsJpeg(canvas, stepQuality);
        lastQuality = stepQuality;
        if (encoded.byteSize <= targetMaxBytes) {
          break;
        }
      }
    }

    return {
      base64Data: encoded.base64Data,
      mimeType: 'image/jpeg',
      previewDataUrl: encoded.previewDataUrl,
      width,
      height,
      byteSize: encoded.byteSize,
      originalBytes,
    };
  } finally {
    decoded.release();
  }
}
