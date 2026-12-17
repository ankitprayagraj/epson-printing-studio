import { jsPDF } from 'jspdf';
import {
  getEffectiveMediaDimensionsMm,
  mmToPx
} from './paperSizes.ts';
import {
  applyColorAdjustments,
  applyHalftoneOrDither,
  compositeRipView,
  generateWhiteUnderbaseMask
} from './pixelProcessor.ts';
import type {
  ArtworkItem,
  ColorTabSettings,
  DirectPrintFormat,
  LayoutSettings,
  PrinterTabSettings,
  RipChannelRole,
  ViewChannelMode,
  WhiteTabSettings
} from './types';

const MAX_SAFE_EXPORT_BYTES = 18 * 1024 * 1024;

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load artwork image into canvas.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Canvas export produced an empty blob.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Render an individual artwork thumbnail/preview applying Color + White + Dither RIP rules.
 */
export async function renderArtworkRipCanvas(
  artwork: ArtworkItem,
  imageElement: HTMLImageElement,
  options: {
    targetWidthPx: number;
    targetHeightPx: number;
    color: ColorTabSettings;
    white: WhiteTabSettings;
    viewMode: ViewChannelMode;
  }
): Promise<HTMLCanvasElement> {
  const width = Math.max(1, Math.round(options.targetWidthPx));
  const height = Math.max(1, Math.round(options.targetHeightPx));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  ctx.translate(width / 2, height / 2);
  ctx.scale(artwork.mirrorX ? -1 : 1, artwork.mirrorY ? -1 : 1);
  ctx.rotate((artwork.rotationDeg * Math.PI) / 180);

  const isQuarterTurn =
    artwork.rotationDeg === 90 || artwork.rotationDeg === 270;
  const boxW = isQuarterTurn ? height : width;
  const boxH = isQuarterTurn ? width : height;

  if (artwork.cropState) {
    const imgAspect =
      imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
    const boxAspect = boxW / Math.max(1, boxH);
    const baseW = imgAspect > boxAspect ? boxH * imgAspect : boxW;
    const baseH = imgAspect > boxAspect ? boxH : boxW / imgAspect;
    const scale = Math.max(0.4, Math.min(5, artwork.cropState.scale));
    const drawW = baseW * scale;
    const drawH = baseH * scale;
    const panX = artwork.cropState.offsetX * boxW;
    const panY = artwork.cropState.offsetY * boxH;
    ctx.drawImage(
      imageElement,
      -drawW / 2 + panX,
      -drawH / 2 + panY,
      drawW,
      drawH
    );
  } else {
    ctx.drawImage(imageElement, -boxW / 2, -boxH / 2, boxW, boxH);
  }
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, width, height);
  const adjusted = applyColorAdjustments(imgData.data, options.color);
  const dithered = applyHalftoneOrDither(
    adjusted,
    width,
    height,
    options.color.ditherMode
  );
  const whiteMask = generateWhiteUnderbaseMask(
    dithered,
    width,
    height,
    options.white
  );
  const composited = compositeRipView(
    dithered,
    whiteMask,
    options.viewMode,
    options.white.highlightWhiteOverlay
  );

  const outData = new ImageData(new Uint8ClampedArray(composited), width, height);
  ctx.putImageData(outData, 0, 0);
  return workCanvas;
}

/**
 * Render full media platen at target DPI and export a print-ready Blob under 20 MB.
 */
export async function renderMediaSheetForPrint(params: {
  artworks: ArtworkItem[];
  imageCache: Map<string, HTMLImageElement>;
  printer: PrinterTabSettings;
  layout: LayoutSettings;
  color: ColorTabSettings;
  white: WhiteTabSettings;
  pass: ViewChannelMode;
  format?: DirectPrintFormat;
  opaqueBackground?: boolean;
}): Promise<{ blob: Blob; fileName: string; widthPx: number; heightPx: number; effectiveDpi: number; format: DirectPrintFormat }> {
  const { widthMm, heightMm } = getEffectiveMediaDimensionsMm(
    params.printer,
    params.layout
  );

  const dpiAttempts = [params.printer.exportDpi, 150, 96].filter(
    (dpi, idx, arr) => dpi <= params.printer.exportDpi && arr.indexOf(dpi) === idx
  );

  const targetFormat: DirectPrintFormat =
    params.format ?? params.printer.directPrintFormat ?? 'png';
  const canvasMime = targetFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = targetFormat === 'jpeg' ? 'jpg' : targetFormat;

  for (const dpi of dpiAttempts) {
    const sheetW = mmToPx(widthMm, dpi);
    const sheetH = mmToPx(heightMm, dpi);

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = sheetW;
    sheetCanvas.height = sheetH;
    const ctx = sheetCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable.');
    }

    if (
      params.opaqueBackground ||
      targetFormat === 'jpeg' ||
      targetFormat === 'pdf'
    ) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheetW, sheetH);
    }

    for (const art of params.artworks) {
      if (!art.visible || art.isPlaceholder) continue;
      const imgEl = params.imageCache.get(art.id);
      if (!imgEl) continue;

      const artW = mmToPx(art.widthMm, dpi);
      const artH = mmToPx(art.heightMm, dpi);
      const artX = Math.round((art.xMm / widthMm) * sheetW);
      const artY = Math.round((art.yMm / heightMm) * sheetH);

      const artCanvas = await renderArtworkRipCanvas(art, imgEl, {
        targetWidthPx: artW,
        targetHeightPx: artH,
        color: params.color,
        white: params.white,
        viewMode: params.pass
      });

      ctx.drawImage(artCanvas, artX, artY);
    }

    let blob: Blob;
    if (targetFormat === 'pdf') {
      const pdf = new jsPDF({
        orientation: widthMm > heightMm ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [widthMm, heightMm]
      });
      const imgDataUrl = sheetCanvas.toDataURL('image/png');
      pdf.addImage(imgDataUrl, 'PNG', 0, 0, widthMm, heightMm);
      blob = pdf.output('blob');
    } else {
      blob = await canvasToBlob(
        sheetCanvas,
        canvasMime,
        targetFormat === 'jpeg' ? 0.92 : undefined
      );
    }

    if (blob.size <= MAX_SAFE_EXPORT_BYTES || dpi === dpiAttempts[dpiAttempts.length - 1]) {
      return {
        blob,
        fileName: `rip-${params.pass}-${Date.now()}.${ext}`,
        widthPx: sheetW,
        heightPx: sheetH,
        effectiveDpi: dpi,
        format: targetFormat
      };
    }
  }

  throw new Error('Failed to export RIP print sheet.');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface SvgLayerEntry {
  id: string;
  name: string;
  groupId?: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  dataUrl: string;
}

/**
 * Pure SVG document builder preserving millimeter viewBox and layer groups.
 */
export function buildMediaSheetSvgDocument(params: {
  widthMm: number;
  heightMm: number;
  layers: SvgLayerEntry[];
  backgroundColor?: string;
}): string {
  const { widthMm, heightMm, layers, backgroundColor = '#ffffff' } = params;
  const groups = new Map<string, SvgLayerEntry[]>();
  const ungrouped: SvgLayerEntry[] = [];

  for (const layer of layers) {
    if (layer.groupId) {
      const list = groups.get(layer.groupId) ?? [];
      list.push(layer);
      groups.set(layer.groupId, list);
    } else {
      ungrouped.push(layer);
    }
  }

  const renderImageTag = (layer: SvgLayerEntry) =>
    `  <image id="${escapeXml(layer.id)}" data-name="${escapeXml(layer.name)}" x="${layer.xMm}" y="${layer.yMm}" width="${layer.widthMm}" height="${layer.heightMm}" href="${escapeXml(layer.dataUrl)}" />`;

  const bodyParts: string[] = [
    `  <rect width="${widthMm}" height="${heightMm}" fill="${escapeXml(backgroundColor)}" />`
  ];

  for (const layer of ungrouped) {
    bodyParts.push(renderImageTag(layer));
  }

  for (const [groupId, members] of groups.entries()) {
    bodyParts.push(`  <g id="${escapeXml(groupId)}">`);
    for (const member of members) {
      bodyParts.push(`  ${renderImageTag(member)}`);
    }
    bodyParts.push('  </g>');
  }

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}">\n` +
    `${bodyParts.join('\n')}\n` +
    `</svg>`
  );
}

/**
 * Render all visible RIP-processed layers into a downloadable SVG file.
 */
export async function exportMediaSheetToSvg(params: {
  artworks: ArtworkItem[];
  imageCache: Map<string, HTMLImageElement>;
  printer: PrinterTabSettings;
  layout: LayoutSettings;
  color: ColorTabSettings;
  white: WhiteTabSettings;
  pass: ViewChannelMode;
}): Promise<{ blob: Blob; fileName: string }> {
  const { widthMm, heightMm } = getEffectiveMediaDimensionsMm(
    params.printer,
    params.layout
  );

  const layers: SvgLayerEntry[] = [];
  for (const art of params.artworks) {
    if (!art.visible || art.isPlaceholder) continue;
    const imgEl = params.imageCache.get(art.id);
    if (!imgEl) continue;

    const artW = mmToPx(art.widthMm, params.printer.exportDpi);
    const artH = mmToPx(art.heightMm, params.printer.exportDpi);
    const artCanvas = await renderArtworkRipCanvas(art, imgEl, {
      targetWidthPx: artW,
      targetHeightPx: artH,
      color: params.color,
      white: params.white,
      viewMode: params.pass
    });

    layers.push({
      id: art.id,
      name: art.name,
      groupId: art.groupId,
      xMm: art.xMm,
      yMm: art.yMm,
      widthMm: art.widthMm,
      heightMm: art.heightMm,
      dataUrl: artCanvas.toDataURL('image/png')
    });
  }

  const svgText = buildMediaSheetSvgDocument({
    widthMm,
    heightMm,
    layers,
    backgroundColor: params.pass === 'white' ? '#000000' : '#ffffff'
  });

  return {
    blob: new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }),
    fileName: `rip-${params.pass}-${Date.now()}.svg`
  };
}

/**
 * Render an authentic AcroRIP-style nozzle check & channel calibration pattern.
 */
export async function renderNozzleCheckSheet(
  channels: RipChannelRole[],
  driverLabel: string
): Promise<Blob> {
  const width = 1240;
  const height = 880;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('AcroRIP Web Studio — Printhead Nozzle Check & Channel Map', 60, 70);
  ctx.font = '18px monospace';
  ctx.fillText(`Profile: ${driverLabel} | Timestamp: ${new Date().toISOString()}`, 60, 108);

  const channelPalette: Record<RipChannelRole, string> = {
    C: '#00a8e8',
    M: '#e6007e',
    Y: '#ffd500',
    K: '#111827',
    W1: '#94a3b8',
    W2: '#64748b',
    W3: '#475569',
    W4: '#334155',
    OFF: '#e2e8f0'
  };

  channels.forEach((role, index) => {
    const y = 160 + index * 80;
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`CH${index + 1}: ${role}`, 60, y + 32);

    ctx.strokeStyle = channelPalette[role];
    ctx.lineWidth = 3;
    for (let step = 0; step < 18; step += 1) {
      const x = 220 + step * 52;
      const offsetY = (step % 3) * 10;
      ctx.beginPath();
      ctx.moveTo(x, y + offsetY);
      ctx.lineTo(x + 36, y + offsetY);
      ctx.stroke();
    }

    ctx.fillStyle = channelPalette[role];
    ctx.fillRect(220, y + 42, 920, 14);
  });

  return canvasToBlob(canvas, 'image/png');
}
