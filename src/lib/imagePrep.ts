import { ImageAttachment } from '../types';

export type ScanMode = 'original' | 'soft' | 'scan';

export interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface ImagePrepOptions {
  rotation: 0 | 90 | 180 | 270;
  crop: CropRect;
  scanMode: ScanMode;
  maxDimension?: number;
  quality?: number;
}

export const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1 };

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
    img.src = src;
  });
}

/**
 * Normalizes uneven notebook lighting/shadows using a coarse background grid
 * so blue pen and pencil strokes stay crisp without blowing out thin lines.
 */
export function applyAdaptiveScan(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: 'soft' | 'scan'
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Estimate local paper brightness on a coarse grid (~32px blocks)
  const blockSize = Math.max(16, Math.round(Math.min(width, height) / 28));
  const cols = Math.max(1, Math.ceil(width / blockSize));
  const rows = Math.max(1, Math.ceil(height / blockSize));
  const bgGrid = new Float32Array(cols * rows);

  for (let gy = 0; gy < rows; gy++) {
    const y0 = gy * blockSize;
    const y1 = Math.min(height, y0 + blockSize);
    for (let gx = 0; gx < cols; gx++) {
      const x0 = gx * blockSize;
      const x1 = Math.min(width, x0 + blockSize);
      // Use upper luminance percentile inside each block as paper estimate
      const samples: number[] = [];
      const step = Math.max(1, Math.floor((x1 - x0) / 8));
      const yStep = Math.max(1, Math.floor((y1 - y0) / 8));
      for (let y = y0; y < y1; y += yStep) {
        for (let x = x0; x < x1; x += step) {
          const idx = (y * width + x) * 4;
          const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          samples.push(lum);
        }
      }
      samples.sort((a, b) => a - b);
      const pIdx = Math.min(samples.length - 1, Math.floor(samples.length * 0.85));
      bgGrid[gy * cols + gx] = samples.length > 0 ? Math.max(80, samples[pIdx]) : 220;
    }
  }

  // Smooth the background grid once (3x3 average) to avoid block seams
  const smoothGrid = new Float32Array(cols * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = gy + dy;
          const nx = gx + dx;
          if (ny >= 0 && ny < rows && nx >= 0 && nx < cols) {
            sum += bgGrid[ny * cols + nx];
            count += 1;
          }
        }
      }
      smoothGrid[gy * cols + gx] = count > 0 ? sum / count : 220;
    }
  }

  const contrast = strength === 'scan' ? 1.48 : 1.18;
  const midpoint = strength === 'scan' ? 205 : 155;

  for (let y = 0; y < height; y++) {
    const gy = Math.min(rows - 1, Math.floor(y / blockSize));
    for (let x = 0; x < width; x++) {
      const gx = Math.min(cols - 1, Math.floor(x / blockSize));
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      if (strength === 'scan') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bg = smoothGrid[gy * cols + gx];
        // Normalize against local paper brightness
        let norm = (lum / bg) * 245;
        // High contrast around paper vs ink without clipping thin pencil strokes
        norm = (norm - midpoint) * contrast + midpoint;
        if (norm > 235) norm = 255;
        const out = Math.max(0, Math.min(255, Math.round(norm)));
        data[idx] = out;
        data[idx + 1] = out;
        data[idx + 2] = out;
      } else {
        // Soft mode: preserve subtle color (helpful for colored charts/highlights) while neutralizing shadows
        const bg = smoothGrid[gy * cols + gx];
        const gain = Math.min(1.65, 232 / bg);
        const nr = Math.min(255, Math.max(0, (r * gain - 128) * contrast + 128));
        const ng = Math.min(255, Math.max(0, (g * gain - 128) * contrast + 128));
        const nb = Math.min(255, Math.max(0, (b * gain - 128) * contrast + 128));
        // Reduce saturation gently (25%)
        const gray = 0.299 * nr + 0.587 * ng + 0.114 * nb;
        data[idx] = Math.round(nr * 0.75 + gray * 0.25);
        data[idx + 1] = Math.round(ng * 0.75 + gray * 0.25);
        data[idx + 2] = Math.round(nb * 0.75 + gray * 0.25);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Renders an image with rotation, normalized crop, optional adaptive scan,
 * and smart resolution scaling preserving fine text/formula strokes.
 */
export async function renderPreparedImage(
  src: string,
  baseName: string,
  options: ImagePrepOptions
): Promise<ImageAttachment & { width: number; height: number; sizeKb: number }> {
  const img = await loadImageElement(src);
  const rotatedSwapped = options.rotation === 90 || options.rotation === 270;
  const fullW = rotatedSwapped ? img.naturalHeight : img.naturalWidth;
  const fullH = rotatedSwapped ? img.naturalWidth : img.naturalHeight;

  // Step 1: Rotate onto an offscreen canvas (capped safely so mobile Safari memory stays happy)
  const preMax = 2400;
  const preScale = Math.min(1, preMax / Math.max(fullW, fullH));
  const rotW = Math.max(1, Math.round(fullW * preScale));
  const rotH = Math.max(1, Math.round(fullH * preScale));

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) throw new Error('Canvas indisponível neste navegador.');

  rotCtx.save();
  rotCtx.translate(rotW / 2, rotH / 2);
  rotCtx.rotate((options.rotation * Math.PI) / 180);
  const drawW = img.naturalWidth * preScale;
  const drawH = img.naturalHeight * preScale;
  rotCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  rotCtx.restore();

  // Step 2: Apply crop
  const cx = Math.max(0, Math.min(0.95, options.crop.x));
  const cy = Math.max(0, Math.min(0.95, options.crop.y));
  const cw = Math.max(0.05, Math.min(1 - cx, options.crop.w));
  const ch = Math.max(0.05, Math.min(1 - cy, options.crop.h));

  const sx = Math.round(cx * rotW);
  const sy = Math.round(cy * rotH);
  const sw = Math.max(1, Math.round(cw * rotW));
  const sh = Math.max(1, Math.round(ch * rotH));

  // Step 3: Output canvas with smart maxDimension (preserve fine handwriting strokes!)
  const maxDim = options.maxDimension ?? 1920;
  const outScale = Math.min(1, maxDim / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * outScale));
  const outH = Math.max(1, Math.round(sh * outScale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Canvas indisponível neste navegador.');

  outCtx.fillStyle = '#ffffff';
  outCtx.fillRect(0, 0, outW, outH);
  outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  if (options.scanMode === 'scan' || options.scanMode === 'soft') {
    applyAdaptiveScan(outCtx, outW, outH, options.scanMode);
  }

  const quality = options.quality ?? 0.88;
  const dataUrl = outCanvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
  const cleanName = baseName.replace(/\.[^/.]+$/, '') || 'imagem';

  return {
    data: base64,
    mimeType: 'image/jpeg',
    previewUrl: dataUrl,
    name: options.scanMode === 'scan' ? `${cleanName}-scan.jpg` : `${cleanName}.jpg`,
    width: outW,
    height: outH,
    sizeKb,
  };
}

/**
 * Convenience helper for optimizing any newly picked file while keeping fine strokes crisp.
 */
export async function fileToOptimizedImageAttachment(file: File): Promise<ImageAttachment> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Erro ao carregar o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/gif') {
    const commaIdx = rawUrl.indexOf(',');
    return {
      data: rawUrl.slice(commaIdx + 1),
      mimeType: 'image/gif',
      previewUrl: rawUrl,
      name: file.name || 'imagem.gif',
    };
  }

  const prepared = await renderPreparedImage(rawUrl, file.name || 'foto.jpg', {
    rotation: 0,
    crop: FULL_CROP,
    scanMode: 'original',
    maxDimension: 1920,
    quality: 0.88,
  });
  return {
    data: prepared.data,
    mimeType: prepared.mimeType,
    previewUrl: prepared.previewUrl,
    name: prepared.name,
  };
}
