export type UnitSystem = 'mm' | 'cm' | 'inch';

export type ViewChannelMode = 'combined' | 'color' | 'white';

export type SubstrateMode =
  | 'dtf-film'
  | 'black-garment'
  | 'white-garment'
  | 'uv-clear';

export type PrintModeCode = 'document' | 'photo';
export type DirectPrintFormat = 'png' | 'jpeg' | 'pdf';
export type ExportFormat = 'png' | 'jpeg' | 'pdf' | 'svg' | 'psd';

export type PaperSizeCode =
  | 'ps_a3'
  | 'ps_a4'
  | 'ps_a5'
  | 'ps_a6'
  | 'ps_b5'
  | 'ps_tabloid'
  | 'ps_letter'
  | 'ps_legal'
  | 'ps_halfletter'
  | 'ps_kg'
  | 'ps_l'
  | 'ps_2l'
  | 'ps_10x12'
  | 'ps_8x10'
  | 'ps_hivision'
  | 'ps_5x8'
  | 'ps_postcard';

export type PaperTypeCode =
  | 'pt_plainpaper'
  | 'pt_photopaper'
  | 'pt_hagaki'
  | 'pt_hagakiphoto'
  | 'pt_hagakiinkjet'
  | 'pt_roll';

export type PaperSourceCode =
  | 'auto'
  | 'rear'
  | 'front1'
  | 'front2'
  | 'front3'
  | 'front4'
  | 'roll';

export type PrintQualityCode = 'high' | 'normal' | 'draft';
export type DoubleSidedCode = 'none' | 'long' | 'short';
export type ColorModeCode = 'color' | 'mono';
export type DitherMode = 'contone' | 'floyd-steinberg' | 'am-halftone';
export type WhiteUnderbaseMode = 'none' | 'under-color' | 'gradient' | 'fill-all';
export type IccPresetCode = 'srgb' | 'dtf-vibrant' | 'dtg-cotton' | 'uv-gloss';
export type RipChannelRole = 'C' | 'M' | 'Y' | 'K' | 'W1' | 'W2' | 'W3' | 'W4' | 'OFF';

export interface PlacerCropState {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface ArtworkItem {
  id: string;
  name: string;
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: 0 | 90 | 180 | 270;
  mirrorX: boolean;
  mirrorY: boolean;
  lockAspect: boolean;
  visible: boolean;
  groupId?: string;
  locked?: boolean;
  isPlaceholder?: boolean;
  placeholderLabel?: string;
  cropState?: PlacerCropState;
}

export interface LayoutSettings {
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  checkPaperSize: boolean;
  customRollLengthMm: number;
  tileRows: number;
  tileCols: number;
  tileGapXMm: number;
  tileGapYMm: number;
}

export interface PrinterTabSettings {
  driverPresetId: string;
  printMode: PrintModeCode;
  paperSize: PaperSizeCode;
  paperType: PaperTypeCode;
  paperSource: PaperSourceCode;
  printQuality: PrintQualityCode;
  colorMode: ColorModeCode;
  borderless: boolean;
  doubleSided: DoubleSidedCode;
  reverseOrder: boolean;
  copies: number;
  collate: boolean;
  exportDpi: 150 | 300 | 600;
  directPrintFormat: DirectPrintFormat;
  printPassMode: 'composite' | 'two-pass';
  channelMap: RipChannelRole[];
  ripBoost: boolean;
  waveMode: 'off' | 'fine' | 'wide';
  paperCut: boolean;
}

export interface ColorTabSettings {
  cyan: number;
  magenta: number;
  yellow: number;
  black: number;
  inkDensity: number;
  brightness: number;
  contrast: number;
  saturation: number;
  gamma: number;
  iccPreset: IccPresetCode;
  ditherMode: DitherMode;
  customIccName: string;
}

export interface WhiteTabSettings {
  underbaseMode: WhiteUnderbaseMode;
  whiteDensity: number;
  chokePx: number;
  highlightWhiteOverlay: boolean;
}

export interface RipWorkspacePreset {
  version: 1;
  unit: UnitSystem;
  substrate: SubstrateMode;
  layout: LayoutSettings;
  printer: PrinterTabSettings;
  color: ColorTabSettings;
  white: WhiteTabSettings;
}

export interface EpsonAuthStatus {
  configured: boolean;
  apiBaseUrl: string;
  authBaseUrl: string;
  redirectUri: string;
  clientIdMasked: string | null;
  apiKeyMasked: string | null;
  deviceAuth: {
    authenticated: boolean;
    hasAccessToken: boolean;
    accessTokenMasked: string | null;
    expiresAt: string | null;
    expiresInSeconds: number;
    hasRefreshToken: boolean;
    refreshExpiresAt: string | null;
    updatedAt: string | null;
  };
  applicationAuth: {
    authenticated: boolean;
    hasAccessToken: boolean;
    accessTokenMasked: string | null;
    expiresAt: string | null;
    expiresInSeconds: number;
    updatedAt: string | null;
  };
}

export interface EpsonDeviceInfo {
  productName: string;
  serialNumber: string;
  multiByteDisplay: boolean;
  connected: boolean;
}

export interface EpsonCapabilityPaperType {
  paperType: PaperTypeCode;
  borderless: boolean;
  paperSources: PaperSourceCode[];
  printQualities: PrintQualityCode[];
  doubleSided: boolean;
}

export interface EpsonCapabilityPaperSize {
  paperSize: PaperSizeCode;
  paperTypes: EpsonCapabilityPaperType[];
}

export interface EpsonCapabilitiesResponse {
  colorModes: ColorModeCode[];
  resolutions: number[];
  paperSizes: EpsonCapabilityPaperSize[];
}

export interface EpsonPrintSettingsPayload {
  paperSize: PaperSizeCode;
  paperType: PaperTypeCode;
  borderless: boolean;
  printQuality: PrintQualityCode;
  paperSource: PaperSourceCode;
  colorMode: ColorModeCode;
  doubleSided?: DoubleSidedCode;
  reverseOrder?: boolean;
  copies?: number;
  collate?: boolean;
}

export interface PrintQueueJob {
  jobId: string;
  jobName: string;
  printMode: PrintModeCode;
  status: string;
  passLabel: string;
  totalPages?: number;
  startDate?: string;
  updateDate?: string;
  createdAt: string;
  sizeBytes?: number;
  errorMessage?: string;
}

export interface EpsonWebhookEvent {
  type: string;
  jobId: string;
  jobStatus: string;
  updateDate: string;
  receivedAt: string;
}

export interface EpsonNotificationResponse {
  notification: boolean;
  callbackUri: string | null;
  recentWebhookEvents?: EpsonWebhookEvent[];
}
