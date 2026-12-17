export type BrandImageCategory = 'logos' | 'graphics' | 'photos';

export type BrandSectionKey =
  | 'all'
  | 'logos'
  | 'colors'
  | 'fonts'
  | 'graphics'
  | 'photos'
  | 'guidelines';

export interface BrandImageAsset {
  id: string;
  name: string;
  category: BrandImageCategory;
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  tags: string[];
  createdAt: string;
}

export interface BrandColorSwatch {
  id: string;
  name: string;
  hex: string;
  role: 'primary' | 'secondary' | 'accent' | 'neutral';
}

export interface BrandFontPreset {
  id: string;
  label: string;
  role: 'heading' | 'subheading' | 'body';
  fontFamily: string;
  fontSizePt: number;
  fontWeight: '400' | '600' | '700' | '800';
  colorHex: string;
  sampleText: string;
}

export interface BrandKit {
  id: string;
  name: string;
  tagline: string;
  guidelines: string;
  logos: BrandImageAsset[];
  colors: BrandColorSwatch[];
  fonts: BrandFontPreset[];
  graphics: BrandImageAsset[];
  photos: BrandImageAsset[];
  updatedAt: string;
}

const BRAND_KITS_STORAGE_KEY = 'epson_rip_brand_kits_v1';

function makeBrandId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function createDefaultBrandKits(): BrandKit[] {
  return [
    {
      id: 'kit-default-studio',
      name: 'Studio Brand Kit',
      tagline: 'Crisp DTF & Photo Print Identity',
      guidelines:
        'Use Primary Logo on light/transparent backgrounds. Keep 8mm safe margin on A4 sheets.',
      logos: [],
      colors: [
        { id: 'clr-1', name: 'Epson Royal', hex: '#18579b', role: 'primary' },
        { id: 'clr-2', name: 'Sky Cyan', hex: '#0ea5e9', role: 'accent' },
        { id: 'clr-3', name: 'Ink Slate', hex: '#0f172a', role: 'secondary' },
        { id: 'clr-4', name: 'Warm Cream', hex: '#fef3c7', role: 'neutral' }
      ],
      fonts: [
        {
          id: 'font-1',
          label: 'Brand Heading',
          role: 'heading',
          fontFamily: 'Georgia, serif',
          fontSizePt: 36,
          fontWeight: '800',
          colorHex: '#0f172a',
          sampleText: 'STUDIO BRAND'
        },
        {
          id: 'font-2',
          label: 'Subheading',
          role: 'subheading',
          fontFamily: 'Arial, sans-serif',
          fontSizePt: 20,
          fontWeight: '600',
          colorHex: '#18579b',
          sampleText: 'Handcrafted Quality Prints'
        },
        {
          id: 'font-3',
          label: 'Body / Label Copy',
          role: 'body',
          fontFamily: 'monospace',
          fontSizePt: 14,
          fontWeight: '400',
          colorHex: '#334155',
          sampleText: 'Batch #01 • 100% Cotton'
        }
      ],
      graphics: [],
      photos: [],
      updatedAt: new Date().toISOString()
    }
  ];
}

export function loadBrandKitsFromStorage(): BrandKit[] {
  if (typeof window === 'undefined') return createDefaultBrandKits();
  try {
    const raw = window.localStorage.getItem(BRAND_KITS_STORAGE_KEY);
    if (!raw) return createDefaultBrandKits();
    const parsed = JSON.parse(raw) as BrandKit[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createDefaultBrandKits();
    }
    return parsed;
  } catch {
    return createDefaultBrandKits();
  }
}

export function saveBrandKitsToStorage(kits: BrandKit[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(kits));
  } catch {
    // Ignore quota errors on very large image sets
  }
}

export function createBrandKit(existing: BrandKit[], name: string): {
  kits: BrandKit[];
  created: BrandKit;
} {
  const cleanName = name.trim() || `Brand Kit ${existing.length + 1}`;
  const created: BrandKit = {
    id: makeBrandId('kit'),
    name: cleanName,
    tagline: '',
    guidelines: '',
    logos: [],
    colors: [
      { id: makeBrandId('clr'), name: 'Primary', hex: '#18579b', role: 'primary' }
    ],
    fonts: [
      {
        id: makeBrandId('fnt'),
        label: 'Heading',
        role: 'heading',
        fontFamily: 'Arial, sans-serif',
        fontSizePt: 32,
        fontWeight: '700',
        colorHex: '#0f172a',
        sampleText: cleanName.toUpperCase()
      }
    ],
    graphics: [],
    photos: [],
    updatedAt: new Date().toISOString()
  };
  return { kits: [...existing, created], created };
}

export function duplicateBrandKit(existing: BrandKit[], id: string): {
  kits: BrandKit[];
  duplicated: BrandKit | null;
} {
  const source = existing.find((k) => k.id === id);
  if (!source) return { kits: existing, duplicated: null };

  const names = new Set(existing.map((k) => k.name.toLowerCase()));
  let candidate = `${source.name} (Copy)`;
  let counter = 2;
  while (names.has(candidate.toLowerCase())) {
    candidate = `${source.name} (Copy ${counter})`;
    counter += 1;
  }

  const duplicated: BrandKit = {
    ...source,
    id: makeBrandId('kit'),
    name: candidate,
    logos: source.logos.map((a) => ({ ...a, id: makeBrandId('ast') })),
    colors: source.colors.map((c) => ({ ...c, id: makeBrandId('clr') })),
    fonts: source.fonts.map((f) => ({ ...f, id: makeBrandId('fnt') })),
    graphics: source.graphics.map((a) => ({ ...a, id: makeBrandId('ast') })),
    photos: source.photos.map((a) => ({ ...a, id: makeBrandId('ast') })),
    updatedAt: new Date().toISOString()
  };

  return { kits: [...existing, duplicated], duplicated };
}

export function renameBrandKit(
  existing: BrandKit[],
  id: string,
  nextName: string
): BrandKit[] {
  const clean = nextName.trim();
  if (!clean) return existing;
  return existing.map((k) =>
    k.id === id ? { ...k, name: clean, updatedAt: new Date().toISOString() } : k
  );
}

export function deleteBrandKit(existing: BrandKit[], id: string): BrandKit[] {
  if (existing.length <= 1) return existing;
  return existing.filter((k) => k.id !== id);
}

export function addBrandImageAsset(
  kits: BrandKit[],
  kitId: string,
  asset: Omit<BrandImageAsset, 'id' | 'createdAt'>
): BrandKit[] {
  const entry: BrandImageAsset = {
    ...asset,
    id: makeBrandId('ast'),
    createdAt: new Date().toISOString()
  };
  return kits.map((kit) => {
    if (kit.id !== kitId) return kit;
    return {
      ...kit,
      [asset.category]: [...kit[asset.category], entry],
      updatedAt: new Date().toISOString()
    };
  });
}

export function removeBrandImageAsset(
  kits: BrandKit[],
  kitId: string,
  category: BrandImageCategory,
  assetId: string
): BrandKit[] {
  return kits.map((kit) => {
    if (kit.id !== kitId) return kit;
    return {
      ...kit,
      [category]: kit[category].filter((item) => item.id !== assetId),
      updatedAt: new Date().toISOString()
    };
  });
}

export function addBrandColorSwatch(
  kits: BrandKit[],
  kitId: string,
  swatch: Omit<BrandColorSwatch, 'id'>
): BrandKit[] {
  const entry: BrandColorSwatch = { ...swatch, id: makeBrandId('clr') };
  return kits.map((kit) =>
    kit.id === kitId
      ? {
          ...kit,
          colors: [...kit.colors, entry],
          updatedAt: new Date().toISOString()
        }
      : kit
  );
}

export function removeBrandColorSwatch(
  kits: BrandKit[],
  kitId: string,
  swatchId: string
): BrandKit[] {
  return kits.map((kit) =>
    kit.id === kitId
      ? {
          ...kit,
          colors: kit.colors.filter((c) => c.id !== swatchId),
          updatedAt: new Date().toISOString()
        }
      : kit
  );
}

export function addBrandFontPreset(
  kits: BrandKit[],
  kitId: string,
  font: Omit<BrandFontPreset, 'id'>
): BrandKit[] {
  const entry: BrandFontPreset = { ...font, id: makeBrandId('fnt') };
  return kits.map((kit) =>
    kit.id === kitId
      ? {
          ...kit,
          fonts: [...kit.fonts, entry],
          updatedAt: new Date().toISOString()
        }
      : kit
  );
}

export function removeBrandFontPreset(
  kits: BrandKit[],
  kitId: string,
  fontId: string
): BrandKit[] {
  return kits.map((kit) =>
    kit.id === kitId
      ? {
          ...kit,
          fonts: kit.fonts.filter((f) => f.id !== fontId),
          updatedAt: new Date().toISOString()
        }
      : kit
  );
}

export function updateBrandGuidelines(
  kits: BrandKit[],
  kitId: string,
  patch: { tagline?: string; guidelines?: string }
): BrandKit[] {
  return kits.map((kit) =>
    kit.id === kitId
      ? { ...kit, ...patch, updatedAt: new Date().toISOString() }
      : kit
  );
}

export function renderBrandFontStampDataUrl(font: BrandFontPreset): string {
  const text = font.sampleText.trim() || font.label;
  const pxSize = Math.max(24, Math.round(font.fontSizePt * 2.2));
  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');
  if (!measureCtx) return '';

  const fontSpec = `${font.fontWeight} ${pxSize}px ${font.fontFamily}`;
  measureCtx.font = fontSpec;
  const metrics = measureCtx.measureText(text);
  const padX = 28;
  const padY = 20;
  canvas.width = Math.max(120, Math.ceil(metrics.width + padX * 2));
  canvas.height = Math.max(60, Math.ceil(pxSize * 1.45 + padY * 2));

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSpec;
  ctx.fillStyle = font.colorHex || '#0f172a';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padX, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

export function renderBrandColorSwatchDataUrl(swatch: BrandColorSwatch): string {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = swatch.hex || '#18579b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
