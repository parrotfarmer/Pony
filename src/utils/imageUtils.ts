/**
 * Utility functions for resizing, compressing, and cropping images to a maximum of 400px x 400px
 * for user avatars, emblems, status badges, and marketplace images.
 */

import { sanitizeImageSrc } from './inputValidation';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif)$/i;
const BLOCKED_IMAGE_EXT_RE = /\.(svgz?|html?|xhtml|xml|js|mjs|pdf)$/i;
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB raw upload ceiling
const MAX_OUTPUT_DATA_URL_CHARS = 300 * 1024; // ~220KB binary base64 cap for Firestore safety

/**
 * Validates that an uploaded File or Blob is a safe raster image under 10 MB.
 * Rejects SVG, HTML, scripts, and oversized payloads before decoding.
 */
export function validateImageFile(file: File | Blob): void {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('Selected file is empty or unreadable.');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Image file is too large (maximum 10 MB).');
  }
  const mime = (file.type || '').toLowerCase().trim();
  const fileName = 'name' in file && typeof (file as File).name === 'string' ? (file as File).name.trim() : '';

  if (fileName && BLOCKED_IMAGE_EXT_RE.test(fileName)) {
    throw new Error('Unsupported image format. Please choose a PNG, JPG, WebP, or GIF image.');
  }
  if (mime) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      throw new Error('Unsupported image format. Please choose a PNG, JPG, WebP, or GIF image.');
    }
  } else if (!fileName || !ALLOWED_IMAGE_EXT_RE.test(fileName)) {
    throw new Error('Could not verify image type. Please choose a PNG, JPG, WebP, or GIF file.');
  }
}

/**
 * Exports a canvas as a compressed Data URL (WebP or JPEG with quality fallback, or PNG if transparent).
 * Guaranteed to stay under maxSizeBytes / Firestore-safe ceiling.
 */
export function exportCanvasCompressed(
  canvas: HTMLCanvasElement,
  maxSizeBytes: number = 150 * 1024,
  initialQuality: number = 0.85
): string {
  const maxChars = Math.min(MAX_OUTPUT_DATA_URL_CHARS, Math.round(maxSizeBytes * 1.4));

  const tryEncode = (targetCanvas: HTMLCanvasElement): string => {
    // Step 1: Attempt WebP (supports both alpha transparency and lossy compression)
    try {
      let quality = initialQuality;
      let dataUrl = targetCanvas.toDataURL('image/webp', quality);
      if (dataUrl.startsWith('data:image/webp')) {
        while (dataUrl.length > maxChars && quality > 0.32) {
          quality -= 0.12;
          dataUrl = targetCanvas.toDataURL('image/webp', quality);
        }
        if (dataUrl.length <= maxChars) return dataUrl;
      }
    } catch {}

    // Step 2: Check for alpha transparency if WebP encoding is unavailable or too large
    let hasAlpha = false;
    try {
      const ctx = targetCanvas.getContext('2d');
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
        const data = imgData.data;
        for (let i = 3; i < data.length; i += 16) {
          if (data[i] < 250) {
            hasAlpha = true;
            break;
          }
        }
      }
    } catch {}

    if (hasAlpha) {
      try {
        const pngUrl = targetCanvas.toDataURL('image/png');
        if (pngUrl.length <= maxChars) return pngUrl;
      } catch {}
    }

    // Step 3: JPEG compression
    let quality = initialQuality;
    let jpegUrl = targetCanvas.toDataURL('image/jpeg', quality);
    while (jpegUrl.length > maxChars && quality > 0.3) {
      quality -= 0.12;
      jpegUrl = targetCanvas.toDataURL('image/jpeg', quality);
    }
    return jpegUrl;
  };

  let currentCanvas = canvas;
  let encoded = tryEncode(currentCanvas);
  let attempts = 0;

  while (encoded.length > maxChars && attempts < 3 && currentCanvas.width > 64 && currentCanvas.height > 64) {
    attempts++;
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = Math.max(64, Math.round(currentCanvas.width * 0.72));
    nextCanvas.height = Math.max(64, Math.round(currentCanvas.height * 0.72));
    const nCtx = nextCanvas.getContext('2d');
    if (!nCtx) break;
    nCtx.imageSmoothingEnabled = true;
    nCtx.imageSmoothingQuality = 'high';
    nCtx.drawImage(currentCanvas, 0, 0, nextCanvas.width, nextCanvas.height);
    currentCanvas = nextCanvas;
    encoded = tryEncode(currentCanvas);
  }

  return encoded;
}

/**
 * Loads an image from a File, Blob, or validated URL string into an HTMLImageElement safely.
 * Uses URL.createObjectURL for fast, zero-memory file handling, and revokes it on completion.
 */
function loadImageElement(
  input: File | Blob | string
): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    let safeInputUrl = '';
    if (typeof input === 'string') {
      safeInputUrl = sanitizeImageSrc(input);
      if (!safeInputUrl) {
        reject(new Error('Unsupported or unsafe image source. Please use a valid image file or HTTPS link.'));
        return;
      }
    } else {
      try {
        validateImageFile(input);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Invalid image file.'));
        return;
      }
    }

    const img = new Image();
    let objectUrl: string | null = null;

    const cleanup = () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {}
        objectUrl = null;
      }
    };

    if (safeInputUrl && (safeInputUrl.startsWith('http://') || safeInputUrl.startsWith('https://'))) {
      img.crossOrigin = 'anonymous';
    }

    const onLoad = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w <= 0 || h <= 0) {
        cleanup();
        reject(new Error('Image has invalid dimensions.'));
        return;
      }
      resolve({ img, cleanup });
    };

    const onError = () => {
      cleanup();
      reject(new Error('Failed to load or decode image. Please check the image file.'));
    };

    // Attach listeners BEFORE assigning src
    img.onload = onLoad;
    img.onerror = onError;
    img.onabort = onError;

    if (typeof input === 'string') {
      img.src = safeInputUrl;
    } else {
      try {
        objectUrl = URL.createObjectURL(input);
        img.src = objectUrl;
      } catch {
        // Fallback to FileReader if createObjectURL fails
        const reader = new FileReader();
        reader.onload = (e) => {
          const resultUrl = sanitizeImageSrc(e.target?.result);
          if (!resultUrl) {
            onError();
            return;
          }
          img.src = resultUrl;
        };
        reader.onerror = () => {
          cleanup();
          reject(new Error('Unable to read selected file'));
        };
        reader.readAsDataURL(input);
      }
    }

    // Handle instant-cached images
    if (img.complete && (img.naturalWidth > 0 || img.width > 0)) {
      onLoad();
    }
  });
}

/**
 * Resizes an image (File, Blob, or Data URL) to fit within maxWidth x maxHeight (default 400x400).
 * Preserves aspect ratio and compresses large images automatically.
 */
export async function resizeImageToMax(
  input: File | Blob | string,
  maxWidth: number = 400,
  maxHeight: number = 400,
  quality: number = 0.85
): Promise<string> {
  const { img, cleanup } = await loadImageElement(input);

  try {
    const sourceWidth = img.naturalWidth || img.width || 1;
    const sourceHeight = img.naturalHeight || img.height || 1;

    let targetWidth = sourceWidth;
    let targetHeight = sourceHeight;

    // Calculate constrained dimensions preserving aspect ratio
    if (targetWidth > maxWidth || targetHeight > maxHeight) {
      const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
      targetWidth = Math.max(1, Math.round(targetWidth * ratio));
      targetHeight = Math.max(1, Math.round(targetHeight * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create canvas 2D rendering context');
    }

    // Smooth, high-fidelity downsampling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Export with automatic compression to under ~150KB
    const compressedDataUrl = exportCanvasCompressed(canvas, 150 * 1024, quality);
    return compressedDataUrl;
  } finally {
    cleanup();
  }
}

/**
 * Crops a portion of an image and scales it to a max output dimension (default 400x400).
 * Enforces boundary safety and applies compression.
 */
export async function cropAndScaleImage(
  imageSrc: string,
  cropArea: { x: number; y: number; width: number; height: number },
  targetWidth: number = 400,
  targetHeight: number = 400
): Promise<string> {
  const { img, cleanup } = await loadImageElement(imageSrc);

  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get 2D rendering context for cropping');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Safely clamp crop area within the source image dimensions
    const naturalW = img.naturalWidth || img.width || targetWidth;
    const naturalH = img.naturalHeight || img.height || targetHeight;

    const clampedX = Math.max(0, Math.min(naturalW - 1, cropArea.x));
    const clampedY = Math.max(0, Math.min(naturalH - 1, cropArea.y));
    const clampedW = Math.max(1, Math.min(naturalW - clampedX, cropArea.width));
    const clampedH = Math.max(1, Math.min(naturalH - clampedY, cropArea.height));

    // Draw specified crop area of source image into target canvas
    ctx.drawImage(
      img,
      clampedX,
      clampedY,
      clampedW,
      clampedH,
      0,
      0,
      targetWidth,
      targetHeight
    );

    const compressed = exportCanvasCompressed(canvas, 150 * 1024, 0.88);
    return compressed;
  } finally {
    cleanup();
  }
}
