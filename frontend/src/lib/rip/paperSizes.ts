import type {
  ArtworkItem,
  ColorTabSettings,
  EpsonPrintSettingsPayload,
  LayoutSettings,
  PaperSizeCode,
  PaperSourceCode,
  PaperTypeCode,
  PrinterTabSettings,
  RipChannelRole,
  UnitSystem,
  WhiteTabSettings
} from './types';

export interface PaperSizeSpec {
  code: PaperSizeCode;
  label: string;
  widthMm: number;
  heightMm: number;
}

/**
 * Epson Connect V2 Appendix B paper size specifications in millimeters.
 */
export const EPSON_PAPER_SIZES: readonly PaperSizeSpec[] = [
  { code: 'ps_a4', label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { code: 'ps_a3', label: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  { code: 'ps_a5', label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
  { code: 'ps_a6', label: 'A6 (105 × 148 mm)', widthMm: 105, heightMm: 148 },
  { code: 'ps_b5', label: 'B5 (182 × 257 mm)', widthMm: 182, heightMm: 257 },
  { code: 'ps_letter', label: 'Letter (8.5 × 11 in)', widthMm: 216, heightMm: 279 },
  { code: 'ps_legal', label: 'Legal (8.5 × 14 in)', widthMm: 216, heightMm: 356 },
  { code: 'ps_tabloid', label: 'Tabloid / US B (11 × 17 in)', widthMm: 279, heightMm: 431 },
  { code: 'ps_halfletter', label: 'Half Letter (5.5 × 8.5 in)', widthMm: 140, heightMm: 216 },
  { code: 'ps_kg', label: 'KG (102 × 153 mm)', widthMm: 102, heightMm: 153 },
  { code: 'ps_l', label: 'L (89 × 127 mm)', widthMm: 89, heightMm: 127 },
  { code: 'ps_2l', label: '2L (127 × 178 mm)', widthMm: 127, heightMm: 178 },
  { code: 'ps_10x12', label: '10×12 (254 × 305 mm)', widthMm: 254, heightMm: 305 },
  { code: 'ps_8x10', label: '8×10 (203 × 254 mm)', widthMm: 203, heightMm: 254 },
  { code: 'ps_hivision', label: 'Hi-Vision (102 × 181 mm)', widthMm: 102, heightMm: 181 },
  { code: 'ps_5x8', label: '5×8 (130 × 200 mm)', widthMm: 130, heightMm: 200 },
  { code: 'ps_postcard', label: 'Postcard (100 × 148 mm)', widthMm: 100, heightMm: 148 }
];

export const PAPER_TYPE_OPTIONS: ReadonlyArray<{ code: PaperTypeCode; label: string }> = [
  { code: 'pt_plainpaper', label: 'Plain Paper / DTF Film Sheet' },
  { code: 'pt_photopaper', label: 'EPSON Photo / Glossy Film' },
  { code: 'pt_roll', label: 'Roll Film / Continuous Media' },
  { code: 'pt_hagaki', label: 'Postal Postcard' },
  { code: 'pt_hagakiphoto', label: 'Glossy Postcard' },
  { code: 'pt_hagakiinkjet', label: 'Inkjet Postcard' }
];

export const PAPER_SOURCE_OPTIONS: ReadonlyArray<{ code: PaperSourceCode; label: string }> = [
  { code: 'auto', label: 'Auto Select' },
  { code: 'rear', label: 'Rear Feeder (DTF / Thick Media)' },
  { code: 'front1', label: 'Front Tray 1' },
  { code: 'front2', label: 'Front Tray 2' },
  { code: 'front3', label: 'Front Tray 3' },
  { code: 'front4', label: 'Front Tray 4' },
  { code: 'roll', label: 'Roll Paper Unit' }
];

export interface AcroRipDriverPreset {
  id: string;
  label: string;
  edition: 'desktopDTF' | 'wideDTF' | 'epsonConnect';
  defaultPaperSize: PaperSizeCode;
  defaultChannels: RipChannelRole[];
  supportsRoll: boolean;
  supportsPaperCut: boolean;
}

export const ACRORIP_DRIVER_PRESETS: readonly AcroRipDriverPreset[] = [
  {
    id: 'epson-connect-generic',
    label: 'Epson Connect V2 Universal Printer',
    edition: 'epsonConnect',
    defaultPaperSize: 'ps_a4',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2'],
    supportsRoll: true,
    supportsPaperCut: false
  },
  {
    id: 'epson-l1800',
    label: 'Epson EcoTank L1800 (6-Ch DTF)',
    edition: 'desktopDTF',
    defaultPaperSize: 'ps_a3',
    defaultChannels: ['Y', 'K', 'W1', 'W2', 'M', 'C'],
    supportsRoll: true,
    supportsPaperCut: false
  },
  {
    id: 'epson-l805-l8050',
    label: 'Epson L805 / L8050 (6-Ch Desktop)',
    edition: 'desktopDTF',
    defaultPaperSize: 'ps_a4',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2'],
    supportsRoll: false,
    supportsPaperCut: false
  },
  {
    id: 'epson-et8550',
    label: 'Epson EcoTank Photo ET-8550 (A3+)',
    edition: 'desktopDTF',
    defaultPaperSize: 'ps_a3',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2'],
    supportsRoll: true,
    supportsPaperCut: false
  },
  {
    id: 'epson-xp15000',
    label: 'Epson Expression Photo XP-15000',
    edition: 'desktopDTF',
    defaultPaperSize: 'ps_a3',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2'],
    supportsRoll: true,
    supportsPaperCut: false
  },
  {
    id: 'epson-p600-p800',
    label: 'Epson SureColor P600 / P800 (8-Ch)',
    edition: 'wideDTF',
    defaultPaperSize: 'ps_a3',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2', 'W3', 'W4'],
    supportsRoll: true,
    supportsPaperCut: true
  },
  {
    id: 'epson-i3200-wide',
    label: 'Epson XP600 / I1600 / I3200 Wide DTF',
    edition: 'wideDTF',
    defaultPaperSize: 'ps_tabloid',
    defaultChannels: ['C', 'M', 'Y', 'K', 'W1', 'W2', 'W3', 'W4'],
    supportsRoll: true,
    supportsPaperCut: true
  }
];

const MM_PER_INCH = 25.4;

export function getPaperSizeSpec(code: PaperSizeCode): PaperSizeSpec {
  return (
    EPSON_PAPER_SIZES.find((item) => item.code === code) ?? EPSON_PAPER_SIZES[0]
  );
}

export function getEffectiveMediaDimensionsMm(
  printer: Pick<PrinterTabSettings, 'paperSize' | 'paperType'>,
  layout: Pick<LayoutSettings, 'customRollLengthMm'>
): { widthMm: number; heightMm: number } {
  const spec = getPaperSizeSpec(printer.paperSize);
  if (printer.paperType === 'pt_roll' && layout.customRollLengthMm > 0) {
    return {
      widthMm: spec.widthMm,
      heightMm: layout.customRollLengthMm
    };
  }
  return {
    widthMm: spec.widthMm,
    heightMm: spec.heightMm
  };
}

export function mmToUnit(mm: number, unit: UnitSystem): number {
  if (unit === 'cm') return mm / 10;
  if (unit === 'inch') return mm / MM_PER_INCH;
  return mm;
}

export function unitToMm(value: number, unit: UnitSystem): number {
  if (unit === 'cm') return value * 10;
  if (unit === 'inch') return value * MM_PER_INCH;
  return value;
}

export function formatUnitValue(mm: number, unit: UnitSystem): string {
  const converted = mmToUnit(mm, unit);
  return unit === 'mm' ? converted.toFixed(1) : converted.toFixed(2);
}

export function mmToPx(mm: number, dpi: number): number {
  return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
}

export function pxToMm(px: number, dpi: number): number {
  return (px / dpi) * MM_PER_INCH;
}

export function computeEffectiveDpi(artwork: ArtworkItem): number {
  if (artwork.widthMm <= 0 || artwork.heightMm <= 0) {
    return 0;
  }
  const widthInches = artwork.widthMm / MM_PER_INCH;
  const heightInches = artwork.heightMm / MM_PER_INCH;
  const isQuarterTurn = artwork.rotationDeg === 90 || artwork.rotationDeg === 270;
  const sourceW = isQuarterTurn ? artwork.naturalHeight : artwork.naturalWidth;
  const sourceH = isQuarterTurn ? artwork.naturalWidth : artwork.naturalHeight;
  return Math.round(Math.min(sourceW / widthInches, sourceH / heightInches));
}

export function computeTiledArtworks(
  source: ArtworkItem,
  layout: Pick<
    LayoutSettings,
    'tileRows' | 'tileCols' | 'tileGapXMm' | 'tileGapYMm'
  >,
  mediaWidthMm: number,
  mediaHeightMm: number,
  createId: () => string
): ArtworkItem[] {
  const rows = Math.max(1, Math.min(20, Math.floor(layout.tileRows)));
  const cols = Math.max(1, Math.min(20, Math.floor(layout.tileCols)));
  const copies: ArtworkItem[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (row === 0 && col === 0) {
        continue;
      }
      const nextX = source.xMm + col * (source.widthMm + layout.tileGapXMm);
      const nextY = source.yMm + row * (source.heightMm + layout.tileGapYMm);
      if (
        nextX + source.widthMm > mediaWidthMm + 0.5 ||
        nextY + source.heightMm > mediaHeightMm + 0.5
      ) {
        continue;
      }
      copies.push({
        ...source,
        id: createId(),
        name: `${source.name} (${row + 1}x${col + 1})`,
        xMm: Number(nextX.toFixed(2)),
        yMm: Number(nextY.toFixed(2))
      });
    }
  }

  return copies;
}

export function buildEpsonPrintSettings(
  printer: PrinterTabSettings
): EpsonPrintSettingsPayload {
  return {
    paperSize: printer.paperSize,
    paperType: printer.paperType,
    borderless: printer.borderless,
    printQuality: printer.printQuality,
    paperSource: printer.paperSource,
    colorMode: printer.colorMode,
    doubleSided: printer.doubleSided,
    reverseOrder: printer.reverseOrder,
    copies: Math.max(1, Math.min(99, Math.round(printer.copies))),
    collate: printer.collate
  };
}

export const DEFAULT_LAYOUT_SETTINGS: LayoutSettings = {
  marginTopMm: 5,
  marginRightMm: 5,
  marginBottomMm: 5,
  marginLeftMm: 5,
  checkPaperSize: true,
  customRollLengthMm: 450,
  tileRows: 1,
  tileCols: 2,
  tileGapXMm: 6,
  tileGapYMm: 6
};

export const DEFAULT_PRINTER_SETTINGS: PrinterTabSettings = {
  driverPresetId: 'epson-connect-generic',
  printMode: 'document',
  paperSize: 'ps_a4',
  paperType: 'pt_plainpaper',
  paperSource: 'auto',
  printQuality: 'normal',
  colorMode: 'color',
  borderless: false,
  doubleSided: 'none',
  reverseOrder: false,
  copies: 1,
  collate: true,
  exportDpi: 150,
  directPrintFormat: 'png',
  printPassMode: 'composite',
  channelMap: ['C', 'M', 'Y', 'K', 'W1', 'W2'],
  ripBoost: false,
  waveMode: 'off',
  paperCut: false
};

export const DEFAULT_COLOR_SETTINGS: ColorTabSettings = {
  cyan: 100,
  magenta: 100,
  yellow: 100,
  black: 100,
  inkDensity: 100,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  gamma: 1,
  iccPreset: 'dtf-vibrant',
  ditherMode: 'contone',
  customIccName: 'AcroRIP_DTF_sRGB_v2.icc'
};

export const DEFAULT_WHITE_SETTINGS: WhiteTabSettings = {
  underbaseMode: 'under-color',
  whiteDensity: 85,
  chokePx: 1,
  highlightWhiteOverlay: false
};
