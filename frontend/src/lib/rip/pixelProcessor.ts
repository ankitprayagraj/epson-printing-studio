import type {
  ColorTabSettings,
  DitherMode,
  IccPresetCode,
  ViewChannelMode,
  WhiteTabSettings
} from './types';

function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

const ICC_PRESET_FACTORS: Record<
  IccPresetCode,
  { saturationBoost: number; contrastBoost: number; gammaShift: number }
> = {
  srgb: { saturationBoost: 1.0, contrastBoost: 1.0, gammaShift: 1.0 },
  'dtf-vibrant': { saturationBoost: 1.12, contrastBoost: 1.06, gammaShift: 0.96 },
  'dtg-cotton': { saturationBoost: 1.05, contrastBoost: 1.02, gammaShift: 1.04 },
  'uv-gloss': { saturationBoost: 1.16, contrastBoost: 1.1, gammaShift: 0.94 }
};

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

/**
 * Apply brightness, contrast, saturation, gamma, ICC curve, and CMYK ink limits
 * in-place on an RGBA pixel buffer (returns a new Uint8ClampedArray).
 */
export function applyColorAdjustments(
  rgbaData: Uint8ClampedArray,
  color: ColorTabSettings
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(rgbaData.length);
  const icc = ICC_PRESET_FACTORS[color.iccPreset];

  const densityScale = Math.max(0.1, Math.min(1, color.inkDensity / 100));
  const cLimit = (Math.max(0, Math.min(100, color.cyan)) / 100) * densityScale;
  const mLimit = (Math.max(0, Math.min(100, color.magenta)) / 100) * densityScale;
  const yLimit = (Math.max(0, Math.min(100, color.yellow)) / 100) * densityScale;
  const kLimit = (Math.max(0, Math.min(100, color.black)) / 100) * densityScale;

  const brightnessOffset = (color.brightness / 100) * 255;
  const contrastFactor =
    ((259 * (color.contrast + 255)) / (255 * (259 - color.contrast))) *
    icc.contrastBoost;
  const satScale = (1 + color.saturation / 100) * icc.saturationBoost;
  const effectiveGamma = Math.max(0.4, Math.min(2.4, color.gamma * icc.gammaShift));

  for (let i = 0; i < rgbaData.length; i += 4) {
    const alpha = rgbaData[i + 3];
    if (alpha === 0) {
      output[i] = 0;
      output[i + 1] = 0;
      output[i + 2] = 0;
      output[i + 3] = 0;
      continue;
    }

    let r = rgbaData[i];
    let g = rgbaData[i + 1];
    let b = rgbaData[i + 2];

    // Brightness + Contrast
    r = contrastFactor * (r + brightnessOffset - 128) + 128;
    g = contrastFactor * (g + brightnessOffset - 128) + 128;
    b = contrastFactor * (b + brightnessOffset - 128) + 128;

    r = clampByte(r);
    g = clampByte(g);
    b = clampByte(b);

    // Saturation
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clampByte(luma + (r - luma) * satScale);
    g = clampByte(luma + (g - luma) * satScale);
    b = clampByte(luma + (b - luma) * satScale);

    // Gamma
    if (Math.abs(effectiveGamma - 1) > 0.005) {
      const invGamma = 1 / effectiveGamma;
      r = clampByte(Math.pow(r / 255, invGamma) * 255);
      g = clampByte(Math.pow(g / 255, invGamma) * 255);
      b = clampByte(Math.pow(b / 255, invGamma) * 255);
    }

    // CMYK ink channel limits: scale CMY subtraction & black component
    const nr = r / 255;
    const ng = g / 255;
    const nb = b / 255;
    const k = 1 - Math.max(nr, ng, nb);

    let c = k < 1 ? (1 - nr - k) / (1 - k) : 0;
    let m = k < 1 ? (1 - ng - k) / (1 - k) : 0;
    let y = k < 1 ? (1 - nb - k) / (1 - k) : 0;

    c *= cLimit;
    m *= mLimit;
    y *= yLimit;
    const kOut = k * kLimit;

    output[i] = clampByte((1 - Math.min(1, c * (1 - kOut) + kOut)) * 255);
    output[i + 1] = clampByte((1 - Math.min(1, m * (1 - kOut) + kOut)) * 255);
    output[i + 2] = clampByte((1 - Math.min(1, y * (1 - kOut) + kOut)) * 255);
    output[i + 3] = alpha;
  }

  return output;
}

/**
 * Apply FM Floyd-Steinberg error diffusion or AM ordered halftone screening.
 */
export function applyHalftoneOrDither(
  rgbaData: Uint8ClampedArray,
  width: number,
  height: number,
  ditherMode: DitherMode
): Uint8ClampedArray {
  if (ditherMode === 'contone') {
    return new Uint8ClampedArray(rgbaData);
  }

  const output = new Uint8ClampedArray(rgbaData);

  if (ditherMode === 'am-halftone') {
    for (let y = 0; y < height; y += 1) {
      const row = BAYER_4X4[y & 3];
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        if (output[idx + 3] === 0) continue;
        const threshold = ((row[x & 3] + 0.5) / 16) * 255;
        output[idx] = output[idx] >= threshold ? 255 : 0;
        output[idx + 1] = output[idx + 1] >= threshold ? 255 : 0;
        output[idx + 2] = output[idx + 2] >= threshold ? 255 : 0;
      }
    }
    return output;
  }

  // Floyd-Steinberg stochastic FM dithering across 5 quantization levels per channel
  const work = new Float32Array(rgbaData.length);
  for (let i = 0; i < rgbaData.length; i += 1) {
    work[i] = rgbaData[i];
  }

  const levels = 4;
  const step = 255 / levels;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      if (rgbaData[idx + 3] === 0) continue;

      for (let ch = 0; ch < 3; ch += 1) {
        const oldVal = work[idx + ch];
        const newVal = Math.round(Math.max(0, Math.min(255, oldVal)) / step) * step;
        output[idx + ch] = clampByte(newVal);
        const err = oldVal - newVal;

        if (x + 1 < width) {
          work[idx + 4 + ch] += (err * 7) / 16;
        }
        if (y + 1 < height) {
          if (x > 0) {
            work[((y + 1) * width + (x - 1)) * 4 + ch] += (err * 3) / 16;
          }
          work[((y + 1) * width + x) * 4 + ch] += (err * 5) / 16;
          if (x + 1 < width) {
            work[((y + 1) * width + (x + 1)) * 4 + ch] += (err * 1) / 16;
          }
        }
      }
    }
  }

  return output;
}

/**
 * Generate a white ink underbase mask (0..255 per pixel) with morphological choke erosion.
 */
export function generateWhiteUnderbaseMask(
  rgbaData: Uint8ClampedArray,
  width: number,
  height: number,
  white: WhiteTabSettings
): Uint8ClampedArray {
  const pixelCount = width * height;
  let mask = new Uint8ClampedArray(pixelCount);

  if (white.underbaseMode === 'none' || white.whiteDensity <= 0) {
    return mask;
  }

  const density = Math.max(0, Math.min(1, white.whiteDensity / 100));

  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4;
    const r = rgbaData[p];
    const g = rgbaData[p + 1];
    const b = rgbaData[p + 2];
    const a = rgbaData[p + 3];

    if (white.underbaseMode === 'fill-all') {
      mask[i] = clampByte(255 * density);
      continue;
    }

    if (a < 12) {
      mask[i] = 0;
      continue;
    }

    if (white.underbaseMode === 'under-color') {
      mask[i] = clampByte(a * density);
      continue;
    }

    // gradient mode: stronger white under darker/more opaque tones
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const weight = Math.max(0.25, 1 - luminance * 0.45);
    mask[i] = clampByte(a * weight * density);
  }

  // Apply morphological erosion (`chokePx`) so white edge tucks cleanly under color
  const iterations = Math.max(0, Math.min(6, Math.round(white.chokePx)));
  for (let step = 0; step < iterations; step += 1) {
    const eroded = new Uint8ClampedArray(pixelCount);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          eroded[idx] = 0;
          continue;
        }
        const minVal = Math.min(
          mask[idx],
          mask[idx - 1],
          mask[idx + 1],
          mask[idx - width],
          mask[idx + width]
        );
        eroded[idx] = minVal;
      }
    }
    mask = eroded;
  }

  return mask;
}

/**
 * Produce final RGBA pixels for preview or print pass according to channel view mode.
 */
export function compositeRipView(
  colorRgba: Uint8ClampedArray,
  whiteMask: Uint8ClampedArray,
  viewMode: ViewChannelMode,
  highlightWhiteOverlay = false
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(colorRgba.length);

  for (let p = 0, i = 0; p < colorRgba.length; p += 4, i += 1) {
    const w = whiteMask[i];

    if (viewMode === 'white') {
      if (w === 0) {
        output[p + 3] = 0;
        continue;
      }
      output[p] = highlightWhiteOverlay ? 185 : 255;
      output[p + 1] = highlightWhiteOverlay ? 235 : 255;
      output[p + 2] = 255;
      output[p + 3] = w;
      continue;
    }

    if (viewMode === 'color') {
      output[p] = colorRgba[p];
      output[p + 1] = colorRgba[p + 1];
      output[p + 2] = colorRgba[p + 2];
      output[p + 3] = colorRgba[p + 3];
      continue;
    }

    // Combined view: composite color layer over white underbase layer
    const srcA = colorRgba[p + 3] / 255;
    const whiteA = w / 255;
    const outA = srcA + whiteA * (1 - srcA);

    if (outA <= 0.001) {
      output[p + 3] = 0;
      continue;
    }

    const r = (colorRgba[p] * srcA + 255 * whiteA * (1 - srcA)) / outA;
    const g = (colorRgba[p + 1] * srcA + 255 * whiteA * (1 - srcA)) / outA;
    const b = (colorRgba[p + 2] * srcA + 255 * whiteA * (1 - srcA)) / outA;

    output[p] = clampByte(r);
    output[p + 1] = clampByte(g);
    output[p + 2] = clampByte(b);
    output[p + 3] = clampByte(outA * 255);
  }

  return output;
}
