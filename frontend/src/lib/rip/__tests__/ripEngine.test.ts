import assert from 'node:assert/strict';
import test from 'node:test';
import { readPsd, writePsdBuffer } from 'ag-psd';
import { buildMediaSheetSvgDocument } from '../canvasCompositor.ts';
import {
  buildEpsonPrintSettings,
  computeEffectiveDpi,
  computeTiledArtworks,
  DEFAULT_COLOR_SETTINGS,
  DEFAULT_PRINTER_SETTINGS,
  DEFAULT_WHITE_SETTINGS,
  getEffectiveMediaDimensionsMm,
  mmToPx,
  mmToUnit,
  pxToMm,
  unitToMm
} from '../paperSizes.ts';
import {
  applyColorAdjustments,
  applyHalftoneOrDither,
  compositeRipView,
  generateWhiteUnderbaseMask
} from '../pixelProcessor.ts';
import { extractPsdLayersMetadata } from '../psdCodec.ts';
import {
  computePhotoLayoutBoxes,
  PHOTO_LAYOUT_PRESETS
} from '../photoLayouts.ts';
import {
  addBrandColorSwatch,
  addBrandFontPreset,
  addBrandImageAsset,
  createBrandKit,
  createDefaultBrandKits,
  deleteBrandKit,
  duplicateBrandKit,
  removeBrandImageAsset,
  renameBrandKit,
  updateBrandGuidelines
} from '../brandKit.ts';
import {
  createWorkTemplate,
  deleteWorkTemplate,
  duplicateWorkTemplate,
  findWorkTemplate,
  renameWorkTemplate
} from '../workTemplates.ts';
import {
  computeNextStepRepeatPosition,
  computeSnapAndGuides,
  createStepRepeatChain,
  expandSelectionWithGroups,
  reorderArtworksLayer
} from '../smartLayout.ts';
import type { ArtworkItem } from '../types.ts';

test('Unit conversions and Appendix B paper sizes compute accurate dimensions', () => {
  assert.equal(mmToUnit(25.4, 'inch'), 1);
  assert.equal(unitToMm(2.5, 'cm'), 25);
  assert.equal(mmToPx(25.4, 300), 300);
  assert.ok(Math.abs(pxToMm(300, 300) - 25.4) < 0.001);

  const a4 = getEffectiveMediaDimensionsMm(DEFAULT_PRINTER_SETTINGS, {
    customRollLengthMm: 450
  });
  assert.deepEqual(a4, { widthMm: 210, heightMm: 297 });

  const roll = getEffectiveMediaDimensionsMm(
    { ...DEFAULT_PRINTER_SETTINGS, paperSize: 'ps_a3', paperType: 'pt_roll' },
    { customRollLengthMm: 600 }
  );
  assert.deepEqual(roll, { widthMm: 297, heightMm: 600 });
});

test('computeEffectiveDpi and computeTiledArtworks respect bounds and rotation', () => {
  const artwork: ArtworkItem = {
    id: 'art-1',
    name: 'logo.png',
    src: 'data:image/png;base64,',
    naturalWidth: 1200,
    naturalHeight: 600,
    xMm: 10,
    yMm: 10,
    widthMm: 50.8,
    heightMm: 25.4,
    rotationDeg: 0,
    mirrorX: true,
    mirrorY: false,
    lockAspect: true,
    visible: true
  };

  assert.equal(computeEffectiveDpi(artwork), 600);

  let counter = 0;
  const copies = computeTiledArtworks(
    artwork,
    { tileRows: 2, tileCols: 3, tileGapXMm: 10, tileGapYMm: 10 },
    210,
    297,
    () => `copy-${++counter}`
  );

  // 2x3 = 6 total minus original (0,0) = 5 copies within A4 bounds
  assert.equal(copies.length, 5);
  assert.equal(copies[0].xMm, 70.8);
  assert.equal(copies[0].yMm, 10);
});

test('Color ink limit scaling, Floyd-Steinberg dither, and AM halftone produce valid RGBA', () => {
  // 2x2 solid red & semi-transparent blue pixels
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 128, 255, 255,
    20, 20, 20, 255,
    0, 0, 0, 0
  ]);

  const adjusted = applyColorAdjustments(rgba, {
    ...DEFAULT_COLOR_SETTINGS,
    inkDensity: 50,
    iccPreset: 'srgb'
  });

  // Transparent pixel stays transparent
  assert.equal(adjusted[15], 0);
  // Ink limit 50% lightens saturated channels (less ink deposited)
  assert.ok(adjusted[1] > 0 && adjusted[2] > 0);

  const fmDither = applyHalftoneOrDither(rgba, 2, 2, 'floyd-steinberg');
  assert.equal(fmDither.length, 16);
  assert.equal(fmDither[15], 0);

  const amHalftone = applyHalftoneOrDither(rgba, 2, 2, 'am-halftone');
  assert.ok(amHalftone[0] === 0 || amHalftone[0] === 255);
});

test('White underbase mask handles under-color, fill-all, choke erosion, and View White composite', () => {
  // 3x3 image with center 3x3 opaque square except outer border transparent -> chokePx=1 erodes edges
  const width = 5;
  const height = 5;
  const rgba = new Uint8ClampedArray(width * height * 4);

  for (let y = 1; y <= 3; y += 1) {
    for (let x = 1; x <= 3; x += 1) {
      const p = (y * width + x) * 4;
      rgba[p] = 200;
      rgba[p + 1] = 40;
      rgba[p + 2] = 40;
      rgba[p + 3] = 255;
    }
  }

  const noChoke = generateWhiteUnderbaseMask(rgba, width, height, {
    ...DEFAULT_WHITE_SETTINGS,
    underbaseMode: 'under-color',
    whiteDensity: 100,
    chokePx: 0
  });
  // Corner of 3x3 block at (1,1) is full white
  assert.equal(noChoke[1 * width + 1], 255);

  const choked = generateWhiteUnderbaseMask(rgba, width, height, {
    ...DEFAULT_WHITE_SETTINGS,
    underbaseMode: 'under-color',
    whiteDensity: 100,
    chokePx: 1
  });
  // Edge (1,1) eroded to 0 while center (2,2) stays 255
  assert.equal(choked[1 * width + 1], 0);
  assert.equal(choked[2 * width + 2], 255);

  const fillAll = generateWhiteUnderbaseMask(rgba, width, height, {
    ...DEFAULT_WHITE_SETTINGS,
    underbaseMode: 'fill-all',
    whiteDensity: 50,
    chokePx: 0
  });
  assert.equal(fillAll[0], 128);

  const whiteView = compositeRipView(rgba, choked, 'white', true);
  assert.equal(whiteView[(2 * width + 2) * 4 + 3], 255);
  assert.equal(whiteView[(2 * width + 2) * 4], 185);
});

test('buildEpsonPrintSettings outputs valid Epson Connect V2 printSettings contract', () => {
  const payload = buildEpsonPrintSettings({
    ...DEFAULT_PRINTER_SETTINGS,
    copies: 150,
    paperSource: 'rear',
    paperSize: 'ps_a3'
  });

  assert.equal(payload.paperSize, 'ps_a3');
  assert.equal(payload.paperSource, 'rear');
  assert.equal(payload.copies, 99);
});

test('Canva-style Cmd+D step-and-repeat repeats exact aligned margin across continuous duplicates', () => {
  const base: ArtworkItem = {
    id: 'passport-1',
    name: 'passport.png',
    src: 'data:image/png;base64,',
    naturalWidth: 400,
    naturalHeight: 500,
    xMm: 10,
    yMm: 10,
    widthMm: 35,
    heightMm: 45,
    rotationDeg: 0,
    mirrorX: false,
    mirrorY: false,
    lockAspect: true,
    visible: true
  };

  // First Cmd+D creates passport-2; user aligns it horizontally with 2.65mm (~10px) gap
  const copy2Moved: ArtworkItem = {
    ...base,
    id: 'passport-2',
    xMm: 47.65, // 10 + 35 + 2.65
    yMm: 10
  };
  let chain = createStepRepeatChain(base, copy2Moved);

  // Second Cmd+D auto-places passport-3 with same 2.65mm gap and yMm=10 alignment
  const step3 = computeNextStepRepeatPosition(copy2Moved, chain);
  assert.equal(step3.deltaXMm, 37.65);
  assert.equal(step3.deltaYMm, 0);
  assert.equal(step3.xMm, 85.3);
  assert.equal(step3.yMm, 10);

  const copy3: ArtworkItem = { ...copy2Moved, id: 'passport-3', xMm: step3.xMm, yMm: step3.yMm };
  chain = createStepRepeatChain(copy2Moved, copy3, {
    deltaXMm: step3.deltaXMm,
    deltaYMm: step3.deltaYMm
  });

  // Third Cmd+D continues chain to passport-4
  const step4 = computeNextStepRepeatPosition(copy3, chain);
  assert.equal(step4.xMm, 122.95);
  assert.equal(step4.yMm, 10);
});

test('computeSnapAndGuides snaps top-edge alignment and reports neighbor gap', () => {
  const first: ArtworkItem = {
    id: 'a1',
    name: 'label.png',
    src: '',
    naturalWidth: 300,
    naturalHeight: 200,
    xMm: 10,
    yMm: 20,
    widthMm: 40,
    heightMm: 30,
    rotationDeg: 0,
    mirrorX: false,
    mirrorY: false,
    lockAspect: true,
    visible: true
  };

  const dragging: ArtworkItem = {
    ...first,
    id: 'a2',
    xMm: 52.65, // 2.65mm (~10px) gap to the right of first
    yMm: 21.1 // within 2mm threshold of yMm=20
  };

  const snap = computeSnapAndGuides(dragging, [first], 210, 297, 2.0);
  assert.equal(snap.yMm, 20);
  assert.ok(snap.guides.some((g) => g.axis === 'y' && g.posMm === 20));
  assert.ok(snap.spacingBadges.some((b) => b.axis === 'x' && b.gapMm === 2.65));
});

test('expandSelectionWithGroups and reorderArtworksLayer handle layer grouping and z-order', () => {
  const base: ArtworkItem = {
    id: 'l1',
    name: 'layer',
    src: '',
    naturalWidth: 100,
    naturalHeight: 100,
    xMm: 0,
    yMm: 0,
    widthMm: 20,
    heightMm: 20,
    rotationDeg: 0,
    mirrorX: false,
    mirrorY: false,
    lockAspect: true,
    visible: true
  };
  const items: ArtworkItem[] = [
    { ...base, id: 'l1', groupId: 'grp-1' },
    { ...base, id: 'l2', groupId: 'grp-1' },
    { ...base, id: 'l3' }
  ];

  const expanded = expandSelectionWithGroups(['l1'], items);
  assert.deepEqual(expanded, ['l1', 'l2']);

  const reorderedFront = reorderArtworksLayer(items, ['l1'], 'front');
  assert.deepEqual(
    reorderedFront.map((i) => i.id),
    ['l2', 'l3', 'l1']
  );

  const reorderedBack = reorderArtworksLayer(reorderedFront, ['l1'], 'backward');
  assert.deepEqual(
    reorderedBack.map((i) => i.id),
    ['l2', 'l1', 'l3']
  );
});

test('buildMediaSheetSvgDocument preserves millimeter dimensions and grouped layers', () => {
  const svg = buildMediaSheetSvgDocument({
    widthMm: 210,
    heightMm: 297,
    layers: [
      {
        id: 'card-1',
        name: 'Card 1',
        groupId: 'grp-cards',
        xMm: 10,
        yMm: 10,
        widthMm: 85,
        heightMm: 55,
        dataUrl: 'data:image/png;base64,AAAA'
      },
      {
        id: 'logo-1',
        name: 'Logo',
        xMm: 120,
        yMm: 20,
        widthMm: 40,
        heightMm: 40,
        dataUrl: 'data:image/png;base64,BBBB'
      }
    ]
  });

  assert.ok(svg.includes('width="210mm" height="297mm" viewBox="0 0 210 297"'));
  assert.ok(svg.includes('<g id="grp-cards">'));
  assert.ok(svg.includes('data-name="Card 1"'));
  assert.ok(svg.includes('data-name="Logo"'));
});

test('ag-psd writePsdBuffer -> readPsd round-trip preserves folders and layer bounds', () => {
  const buffer = writePsdBuffer({
    width: 600,
    height: 400,
    imageResources: {
      resolutionInfo: {
        horizontalResolution: 300,
        horizontalResolutionUnit: 'PPI',
        widthUnit: 'Centimeters',
        verticalResolution: 300,
        verticalResolutionUnit: 'PPI',
        heightUnit: 'Centimeters'
      }
    },
    children: [
      {
        name: 'PassportGroup',
        opened: true,
        children: [
          {
            name: 'Photo1',
            left: 300,
            top: 0,
            right: 600,
            bottom: 300,
            imageData: {
              width: 300,
              height: 300,
              data: new Uint8ClampedArray(300 * 300 * 4).fill(200)
            }
          }
        ]
      }
    ]
  });

  const parsed = readPsd(buffer, {
    skipCompositeImageData: true,
    skipLayerImageData: true
  });
  const extracted = extractPsdLayersMetadata(parsed, 300);

  assert.equal(extracted.dpi, 300);
  assert.equal(extracted.layers.length, 1);
  assert.equal(extracted.layers[0].layer.name, 'Photo1');
  assert.equal(extracted.layers[0].groupId, 'psd-grp-1');
  assert.equal(extracted.layers[0].xMm, 25.4);
  assert.equal(extracted.layers[0].widthMm, 25.4);
});

test('Work templates support create, duplicate with unique copy names, rename, find, and delete', () => {
  const tpl1 = createWorkTemplate({
    name: 'Ankit Round Labels',
    unit: 'mm',
    viewMode: 'combined',
    substrate: 'white-garment',
    zoom: 0.75,
    layout: {
      marginTopMm: 5,
      marginRightMm: 5,
      marginBottomMm: 5,
      marginLeftMm: 5,
      checkPaperSize: true,
      customRollLengthMm: 450,
      tileRows: 5,
      tileCols: 3,
      tileGapXMm: 12,
      tileGapYMm: 6
    },
    printer: DEFAULT_PRINTER_SETTINGS,
    color: DEFAULT_COLOR_SETTINGS,
    white: DEFAULT_WHITE_SETTINGS,
    artworks: []
  });

  const firstDup = duplicateWorkTemplate([tpl1], tpl1.id);
  assert.equal(firstDup.duplicated?.name, 'Ankit Round Labels (Copy)');

  const secondDup = duplicateWorkTemplate(firstDup.templates, tpl1.id);
  assert.equal(secondDup.duplicated?.name, 'Ankit Round Labels (Copy 2)');

  const renamed = renameWorkTemplate(
    secondDup.templates,
    firstDup.duplicated!.id,
    'Ankit Labels V2'
  );
  const found = findWorkTemplate(renamed, 'V2');
  assert.equal(found?.name, 'Ankit Labels V2');

  const remaining = deleteWorkTemplate(renamed, tpl1.id);
  assert.equal(remaining.length, 2);
});

test('computePhotoLayoutBoxes computes exact millimeter slots with margins and gaps', () => {
  const twoByTwo = PHOTO_LAYOUT_PRESETS.find((p) => p.id === '4-grid-2x2');
  assert.ok(twoByTwo);

  const boxes = computePhotoLayoutBoxes({
    preset: twoByTwo,
    mediaWidthMm: 210,
    mediaHeightMm: 297,
    marginMm: 10,
    gapMm: 10
  });

  assert.equal(boxes.length, 4);
  // Usable width = 190mm, half = 95mm, minus 5mm half-gap = 90mm per slot
  assert.equal(boxes[0].xMm, 10);
  assert.equal(boxes[0].yMm, 10);
  assert.equal(boxes[0].widthMm, 90);
  assert.equal(boxes[1].xMm, 110);
  assert.equal(boxes[1].widthMm, 90);
});

test('Brand Kit supports kits CRUD, asset categories (logos/graphics/photos), colors, fonts, and guidelines', () => {
  const starter = createDefaultBrandKits();
  assert.equal(starter.length, 1);

  const { kits: withSecond, created } = createBrandKit(starter, 'Ankit Kitchen');
  assert.equal(withSecond.length, 2);
  assert.equal(created.name, 'Ankit Kitchen');

  const { kits: withDup, duplicated } = duplicateBrandKit(withSecond, created.id);
  assert.ok(duplicated);
  assert.equal(duplicated.name, 'Ankit Kitchen (Copy)');

  const renamed = renameBrandKit(withDup, duplicated.id, 'Cloud Kitchen V2');
  assert.equal(
    renamed.find((k) => k.id === duplicated.id)?.name,
    'Cloud Kitchen V2'
  );

  let updated = addBrandImageAsset(renamed, created.id, {
    name: 'primary-logo.png',
    category: 'logos',
    src: 'data:image/png;base64,AAA',
    naturalWidth: 500,
    naturalHeight: 500,
    tags: ['logo']
  });
  updated = addBrandImageAsset(updated, created.id, {
    name: 'hero-dish.jpg',
    category: 'photos',
    src: 'data:image/jpeg;base64,BBB',
    naturalWidth: 1200,
    naturalHeight: 800,
    tags: []
  });
  updated = addBrandColorSwatch(updated, created.id, {
    name: 'Saffron',
    hex: '#f59e0b',
    role: 'accent'
  });
  updated = addBrandFontPreset(updated, created.id, {
    label: 'Menu Header',
    role: 'heading',
    fontFamily: 'Georgia, serif',
    fontSizePt: 32,
    fontWeight: '700',
    colorHex: '#111827',
    sampleText: 'ANKIT KITCHEN'
  });
  updated = updateBrandGuidelines(updated, created.id, {
    tagline: 'Fresh Daily',
    guidelines: 'Keep 8mm margin'
  });

  const kit = updated.find((k) => k.id === created.id);
  assert.ok(kit);
  assert.equal(kit.logos.length, 1);
  assert.equal(kit.photos.length, 1);
  assert.equal(kit.colors.length, 2);
  assert.equal(kit.fonts.length, 2);
  assert.equal(kit.tagline, 'Fresh Daily');

  const afterRemove = removeBrandImageAsset(
    updated,
    created.id,
    'logos',
    kit.logos[0].id
  );
  assert.equal(
    afterRemove.find((k) => k.id === created.id)?.logos.length,
    0
  );

  const afterDelete = deleteBrandKit(afterRemove, duplicated.id);
  assert.equal(afterDelete.length, 2);
});
