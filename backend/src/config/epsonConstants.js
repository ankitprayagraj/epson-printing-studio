export const PRINT_MODES = Object.freeze(['document', 'photo']);

export const CAPABILITY_MODES = Object.freeze(['document', 'photo', 'default']);

export const PAPER_SIZES = Object.freeze([
  'ps_a3',
  'ps_a4',
  'ps_a5',
  'ps_a6',
  'ps_b5',
  'ps_tabloid',
  'ps_letter',
  'ps_legal',
  'ps_halfletter',
  'ps_kg',
  'ps_l',
  'ps_2l',
  'ps_10x12',
  'ps_8x10',
  'ps_hivision',
  'ps_5x8',
  'ps_postcard'
]);

export const PAPER_TYPES = Object.freeze([
  'pt_plainpaper',
  'pt_photopaper',
  'pt_hagaki',
  'pt_hagakiphoto',
  'pt_hagakiinkjet',
  'pt_roll'
]);

export const PAPER_SOURCES = Object.freeze([
  'auto',
  'rear',
  'front1',
  'front2',
  'front3',
  'front4',
  'roll'
]);

export const PRINT_QUALITIES = Object.freeze(['high', 'normal', 'draft']);

export const DOUBLE_SIDED_MODES = Object.freeze(['none', 'long', 'short']);

export const COLOR_MODES = Object.freeze(['color', 'mono']);

export const PRINT_JOB_STATUSES = Object.freeze([
  'preparing',
  'pending',
  'processing',
  'media_empty',
  'media_jam',
  'marker_supply_empty',
  'stopped_other',
  'canceled',
  'error_occurred',
  'completed',
  'expired'
]);

export const CALLBACK_JOB_STATUSES = Object.freeze([
  'media_empty',
  'media_jam',
  'marker_supply_empty',
  'stopped_other',
  'canceled',
  'error_occurred',
  'completed',
  'expired'
]);

export const CALLBACK_PRINT_TYPES = Object.freeze(['ImmediatePrint', 'SchedulePrint']);

export const PRINT_JOB_ACTIONS = Object.freeze(['print', 'cancel']);

/**
 * Appendix G printable extensions mapped to Epson-expected Content-Type headers.
 */
export const PRINTABLE_FILE_CONTENT_TYPES = Object.freeze({
  doc: 'application/octet-stream',
  docx: 'application/octet-stream',
  xls: 'application/octet-stream',
  xlsx: 'application/octet-stream',
  ppt: 'application/octet-stream',
  pptx: 'application/octet-stream',
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png'
});

export const ALLOWED_PRINTABLE_EXTENSIONS = Object.freeze(
  Object.keys(PRINTABLE_FILE_CONTENT_TYPES)
);

export const MAX_UPLOAD_FILE_BYTES = 20 * 1024 * 1024;
export const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 3600;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
export const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
export const MAX_WEBHOOK_EVENTS_STORED = 50;
