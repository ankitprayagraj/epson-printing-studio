export interface PhotoLayoutSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PhotoLayoutCategory =
  | '2-slot'
  | '3-slot'
  | '4-slot'
  | 'multi-grid'
  | 'checkerboard';

export interface PhotoLayoutPreset {
  id: string;
  name: string;
  category: PhotoLayoutCategory;
  slots: PhotoLayoutSlot[];
}

export interface ComputedPhotoBox {
  slotIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

function makeUniformGrid(cols: number, rows: number): PhotoLayoutSlot[] {
  const slots: PhotoLayoutSlot[] = [];
  const w = 1 / cols;
  const h = 1 / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      slots.push({ x: c * w, y: r * h, w, h });
    }
  }
  return slots;
}

export const PHOTO_LAYOUT_PRESETS: readonly PhotoLayoutPreset[] = [
  // 2-Slot
  {
    id: '2-rows',
    name: '2-Up Horizontal',
    category: '2-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 }
    ]
  },
  {
    id: '2-cols',
    name: '2-Up Vertical',
    category: '2-slot',
    slots: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 }
    ]
  },
  {
    id: '2-top-hero',
    name: 'Hero Top + Footer',
    category: '2-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.7 },
      { x: 0, y: 0.7, w: 1, h: 0.3 }
    ]
  },
  {
    id: '2-bottom-hero',
    name: 'Header + Hero Bottom',
    category: '2-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.3 },
      { x: 0, y: 0.3, w: 1, h: 0.7 }
    ]
  },
  {
    id: '2-diag-corner',
    name: '2-Up Diagonal',
    category: '2-slot',
    slots: [
      { x: 0, y: 0, w: 0.58, h: 0.48 },
      { x: 0.42, y: 0.52, w: 0.58, h: 0.48 }
    ]
  },

  // 3-Slot
  {
    id: '3-rows',
    name: '3-Up Strip Horizontal',
    category: '3-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 1, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 1, h: 1 / 3 }
    ]
  },
  {
    id: '3-top-2-bottom',
    name: '1 Top + 2 Bottom',
    category: '3-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.55 },
      { x: 0, y: 0.55, w: 0.5, h: 0.45 },
      { x: 0.5, y: 0.55, w: 0.5, h: 0.45 }
    ]
  },
  {
    id: '3-2-top-1-bottom',
    name: '2 Top + 1 Bottom',
    category: '3-slot',
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.45 },
      { x: 0.5, y: 0, w: 0.5, h: 0.45 },
      { x: 0, y: 0.45, w: 1, h: 0.55 }
    ]
  },
  {
    id: '3-1-left-2-right',
    name: '1 Left + 2 Right',
    category: '3-slot',
    slots: [
      { x: 0, y: 0, w: 0.55, h: 1 },
      { x: 0.55, y: 0, w: 0.45, h: 0.5 },
      { x: 0.55, y: 0.5, w: 0.45, h: 0.5 }
    ]
  },
  {
    id: '3-2-left-1-right',
    name: '2 Left + 1 Right',
    category: '3-slot',
    slots: [
      { x: 0, y: 0, w: 0.45, h: 0.5 },
      { x: 0, y: 0.5, w: 0.45, h: 0.5 },
      { x: 0.45, y: 0, w: 0.55, h: 1 }
    ]
  },

  // 4-Slot
  {
    id: '4-grid-2x2',
    name: '2×2 Classic Grid',
    category: '4-slot',
    slots: makeUniformGrid(2, 2)
  },
  {
    id: '4-rows',
    name: '4-Up Strip',
    category: '4-slot',
    slots: makeUniformGrid(1, 4)
  },
  {
    id: '4-hero-top-3-bottom',
    name: '1 Top + 3 Bottom',
    category: '4-slot',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.65 },
      { x: 0, y: 0.65, w: 1 / 3, h: 0.35 },
      { x: 1 / 3, y: 0.65, w: 1 / 3, h: 0.35 },
      { x: 2 / 3, y: 0.65, w: 1 / 3, h: 0.35 }
    ]
  },
  {
    id: '4-3-top-1-bottom',
    name: '3 Top + 1 Bottom',
    category: '4-slot',
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 0.35 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 0.35 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 0.35 },
      { x: 0, y: 0.35, w: 1, h: 0.65 }
    ]
  },
  {
    id: '4-asymmetric-mosaic',
    name: '4-Slot Mosaic',
    category: '4-slot',
    slots: [
      { x: 0, y: 0, w: 0.6, h: 0.55 },
      { x: 0.6, y: 0, w: 0.4, h: 0.55 },
      { x: 0, y: 0.55, w: 0.4, h: 0.45 },
      { x: 0.4, y: 0.55, w: 0.6, h: 0.45 }
    ]
  },

  // Multi-Grid (5, 6, 8, 9, 12, 16)
  {
    id: '5-feature-center',
    name: '5-Slot Feature',
    category: 'multi-grid',
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.35 },
      { x: 0.5, y: 0, w: 0.5, h: 0.35 },
      { x: 0, y: 0.35, w: 1, h: 0.3 },
      { x: 0, y: 0.65, w: 0.5, h: 0.35 },
      { x: 0.5, y: 0.65, w: 0.5, h: 0.35 }
    ]
  },
  {
    id: '6-grid-2x3',
    name: '2×3 Photo Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(2, 3)
  },
  {
    id: '6-grid-3x2',
    name: '3×2 Photo Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(3, 2)
  },
  {
    id: '8-grid-2x4',
    name: '2×4 ID / Wallet Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(2, 4)
  },
  {
    id: '9-grid-3x3',
    name: '3×3 Square Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(3, 3)
  },
  {
    id: '12-grid-3x4',
    name: '3×4 Passport Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(3, 4)
  },
  {
    id: '16-grid-4x4',
    name: '4×4 Mini Photo Grid',
    category: 'multi-grid',
    slots: makeUniformGrid(4, 4)
  },

  // Checkerboard (matching right side of Photo Layout gallery)
  {
    id: 'checker-2x3',
    name: 'Checkerboard 2×3',
    category: 'checkerboard',
    slots: [
      { x: 0.5, y: 0, w: 0.5, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 0.5, h: 1 / 3 },
      { x: 0.5, y: 2 / 3, w: 0.5, h: 1 / 3 }
    ]
  },
  {
    id: 'checker-3x3',
    name: 'Checkerboard 3×3',
    category: 'checkerboard',
    slots: [
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 1 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 }
    ]
  }
];

/**
 * Compute physical millimeter coordinates for every slot inside a Photo Layout preset.
 */
export function computePhotoLayoutBoxes(params: {
  preset: PhotoLayoutPreset;
  mediaWidthMm: number;
  mediaHeightMm: number;
  marginMm: number;
  gapMm: number;
}): ComputedPhotoBox[] {
  const { preset, mediaWidthMm, mediaHeightMm, marginMm, gapMm } = params;
  const safeMargin = Math.max(0, marginMm);
  const safeGap = Math.max(0, gapMm);
  const halfGap = safeGap / 2;

  const usableW = Math.max(20, mediaWidthMm - safeMargin * 2);
  const usableH = Math.max(20, mediaHeightMm - safeMargin * 2);

  return preset.slots.map((slot, index) => {
    const rawX = safeMargin + slot.x * usableW;
    const rawY = safeMargin + slot.y * usableH;
    const rawW = slot.w * usableW;
    const rawH = slot.h * usableH;

    const insetLeft = slot.x > 0.001 ? halfGap : 0;
    const insetRight = slot.x + slot.w < 0.999 ? halfGap : 0;
    const insetTop = slot.y > 0.001 ? halfGap : 0;
    const insetBottom = slot.y + slot.h < 0.999 ? halfGap : 0;

    return {
      slotIndex: index,
      xMm: Number((rawX + insetLeft).toFixed(2)),
      yMm: Number((rawY + insetTop).toFixed(2)),
      widthMm: Number(Math.max(8, rawW - insetLeft - insetRight).toFixed(2)),
      heightMm: Number(Math.max(8, rawH - insetTop - insetBottom).toFixed(2))
    };
  });
}
