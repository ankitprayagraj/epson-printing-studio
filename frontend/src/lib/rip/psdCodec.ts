import { readPsd, writePsdBuffer, type Layer, type Psd } from 'ag-psd';
import { renderArtworkRipCanvas } from './canvasCompositor.ts';
import {
  getEffectiveMediaDimensionsMm,
  mmToPx,
  pxToMm
} from './paperSizes.ts';
import type {
  ArtworkItem,
  ColorTabSettings,
  LayoutSettings,
  PrinterTabSettings,
  ViewChannelMode,
  WhiteTabSettings
} from './types';

export interface ImportedPsdLayer {
  name: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  visible: boolean;
  groupId?: string;
}

/**
 * Pure metadata/group extraction from a parsed ag-psd Psd tree (testable in Node & browser).
 */
export function extractPsdLayersMetadata(
  psd: Psd,
  defaultDpi = 300
): {
  dpi: number;
  layers: Array<{
    layer: Layer;
    groupId?: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
    pixelWidth: number;
    pixelHeight: number;
    visible: boolean;
  }>;
} {
  const dpi =
    Number(psd.imageResources?.resolutionInfo?.horizontalResolution) ||
    defaultDpi;

  const collected: Array<{
    layer: Layer;
    groupId?: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
    pixelWidth: number;
    pixelHeight: number;
    visible: boolean;
  }> = [];

  let groupCounter = 0;

  function walk(nodes: Layer[] | undefined, activeGroupId?: string) {
    if (!nodes) return;
    for (const node of nodes) {
      if (node.children && node.children.length > 0) {
        groupCounter += 1;
        const nextGroupId = `psd-grp-${groupCounter}`;
        walk(node.children, nextGroupId);
        continue;
      }

      const left = node.left ?? 0;
      const top = node.top ?? 0;
      const right = node.right ?? left + (node.canvas?.width ?? 0);
      const bottom = node.bottom ?? top + (node.canvas?.height ?? 0);
      const pixelWidth = Math.max(0, right - left);
      const pixelHeight = Math.max(0, bottom - top);

      if (pixelWidth === 0 || pixelHeight === 0) {
        continue;
      }

      collected.push({
        layer: node,
        groupId: activeGroupId,
        xMm: Number(pxToMm(left, dpi).toFixed(1)),
        yMm: Number(pxToMm(top, dpi).toFixed(1)),
        widthMm: Number(pxToMm(pixelWidth, dpi).toFixed(1)),
        heightMm: Number(pxToMm(pixelHeight, dpi).toFixed(1)),
        pixelWidth,
        pixelHeight,
        visible: !node.hidden
      });
    }
  }

  walk(psd.children);
  return { dpi, layers: collected };
}

/**
 * Import an Adobe Photoshop `.psd` file in the browser, extracting visible layers and groups.
 */
export async function importPsdFile(
  arrayBuffer: ArrayBuffer,
  options: { defaultDpi?: number } = {}
): Promise<ImportedPsdLayer[]> {
  const psd = readPsd(arrayBuffer, {
    skipCompositeImageData: false,
    skipLayerImageData: false
  });

  const { dpi, layers } = extractPsdLayersMetadata(psd, options.defaultDpi ?? 300);
  const imported: ImportedPsdLayer[] = [];

  for (const entry of layers) {
    if (!entry.layer.canvas) continue;
    const dataUrl = entry.layer.canvas.toDataURL('image/png');
    imported.push({
      name: entry.layer.name || 'PSD Layer',
      dataUrl,
      naturalWidth: entry.pixelWidth,
      naturalHeight: entry.pixelHeight,
      xMm: entry.xMm,
      yMm: entry.yMm,
      widthMm: entry.widthMm,
      heightMm: entry.heightMm,
      visible: entry.visible,
      groupId: entry.groupId
    });
  }

  if (imported.length === 0 && psd.canvas) {
    imported.push({
      name: 'PSD Composite',
      dataUrl: psd.canvas.toDataURL('image/png'),
      naturalWidth: psd.width,
      naturalHeight: psd.height,
      xMm: 10,
      yMm: 10,
      widthMm: Number(pxToMm(psd.width, dpi).toFixed(1)),
      heightMm: Number(pxToMm(psd.height, dpi).toFixed(1)),
      visible: true
    });
  }

  return imported;
}

/**
 * Export the current AcroRIP platen as a layered `.psd` preserving groups and optional White Underbase.
 */
export async function exportMediaSheetToPsd(params: {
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
  const dpi = params.printer.exportDpi;
  const sheetW = mmToPx(widthMm, dpi);
  const sheetH = mmToPx(heightMm, dpi);

  const groupedChildren = new Map<string, Layer[]>();
  const topChildren: Layer[] = [];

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

    const layerEntry: Layer = {
      name: art.name,
      left: artX,
      top: artY,
      right: artX + artCanvas.width,
      bottom: artY + artCanvas.height,
      canvas: artCanvas
    };

    if (art.groupId) {
      const list = groupedChildren.get(art.groupId) ?? [];
      list.push(layerEntry);
      groupedChildren.set(art.groupId, list);
    } else {
      topChildren.push(layerEntry);
    }
  }

  for (const [groupId, members] of groupedChildren.entries()) {
    topChildren.push({
      name: groupId,
      opened: true,
      children: members
    });
  }

  if (params.white.underbaseMode !== 'none') {
    const whiteCanvas = document.createElement('canvas');
    whiteCanvas.width = sheetW;
    whiteCanvas.height = sheetH;
    const wCtx = whiteCanvas.getContext('2d');
    if (wCtx) {
      for (const art of params.artworks) {
        if (!art.visible || art.isPlaceholder) continue;
        const imgEl = params.imageCache.get(art.id);
        if (!imgEl) continue;
        const artW = mmToPx(art.widthMm, dpi);
        const artH = mmToPx(art.heightMm, dpi);
        const artX = Math.round((art.xMm / widthMm) * sheetW);
        const artY = Math.round((art.yMm / heightMm) * sheetH);
        const maskCanvas = await renderArtworkRipCanvas(art, imgEl, {
          targetWidthPx: artW,
          targetHeightPx: artH,
          color: params.color,
          white: params.white,
          viewMode: 'white'
        });
        wCtx.drawImage(maskCanvas, artX, artY);
      }

      topChildren.unshift({
        name: 'White_Underbase',
        left: 0,
        top: 0,
        right: sheetW,
        bottom: sheetH,
        canvas: whiteCanvas
      });
    }
  }

  const buffer = writePsdBuffer({
    width: sheetW,
    height: sheetH,
    imageResources: {
      resolutionInfo: {
        horizontalResolution: dpi,
        horizontalResolutionUnit: 'PPI',
        widthUnit: 'Centimeters',
        verticalResolution: dpi,
        verticalResolutionUnit: 'PPI',
        heightUnit: 'Centimeters'
      }
    },
    children: topChildren
  });

  return {
    blob: new Blob([new Uint8Array(buffer)], { type: 'application/octet-stream' }),
    fileName: `rip-${params.pass}-${Date.now()}.psd`
  };
}
