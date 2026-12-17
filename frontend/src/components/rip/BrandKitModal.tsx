'use client';

import {
  Check,
  Copy,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Palette,
  Pencil,
  Plus,
  Search,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X
} from 'lucide-react';
import { useRef, useState } from 'react';
import type {
  BrandColorSwatch,
  BrandFontPreset,
  BrandImageAsset,
  BrandImageCategory,
  BrandKit,
  BrandSectionKey
} from '@/lib/rip/brandKit';

interface BrandKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  kits: BrandKit[];
  activeKitId: string;
  onSelectKit: (id: string) => void;
  onCreateKit: (name: string) => void;
  onDuplicateKit: (id: string) => void;
  onRenameKit: (id: string, nextName: string) => void;
  onDeleteKit: (id: string) => void;
  onAddImageAssets: (
    kitId: string,
    category: BrandImageCategory,
    files: FileList
  ) => Promise<void>;
  onRemoveImageAsset: (
    kitId: string,
    category: BrandImageCategory,
    assetId: string
  ) => void;
  onAddColorSwatch: (
    kitId: string,
    swatch: Omit<BrandColorSwatch, 'id'>
  ) => void;
  onRemoveColorSwatch: (kitId: string, swatchId: string) => void;
  onAddFontPreset: (kitId: string, font: Omit<BrandFontPreset, 'id'>) => void;
  onRemoveFontPreset: (kitId: string, fontId: string) => void;
  onUpdateGuidelines: (
    kitId: string,
    patch: { tagline?: string; guidelines?: string }
  ) => void;
  onPlaceImageOnCanvas: (asset: BrandImageAsset, fillSelectedPlacer?: boolean) => void;
  onPlaceFontOnCanvas: (font: BrandFontPreset) => void;
  onPlaceColorOnCanvas: (swatch: BrandColorSwatch) => void;
  hasSelectedPlaceholder: boolean;
}

const SECTION_TABS: Array<{
  id: BrandSectionKey;
  label: string;
}> = [
  { id: 'all', label: 'All Sections' },
  { id: 'logos', label: 'Logos' },
  { id: 'colors', label: 'Colors' },
  { id: 'fonts', label: 'Fonts' },
  { id: 'graphics', label: 'Graphics' },
  { id: 'photos', label: 'Photos' },
  { id: 'guidelines', label: 'Guidelines' }
];

const FONT_FAMILIES = [
  'Georgia, serif',
  'Arial, sans-serif',
  'Trebuchet MS, sans-serif',
  'Verdana, sans-serif',
  'Courier New, monospace',
  'Impact, sans-serif'
];

export function BrandKitModal({
  isOpen,
  onClose,
  kits,
  activeKitId,
  onSelectKit,
  onCreateKit,
  onDuplicateKit,
  onRenameKit,
  onDeleteKit,
  onAddImageAssets,
  onRemoveImageAsset,
  onAddColorSwatch,
  onRemoveColorSwatch,
  onAddFontPreset,
  onRemoveFontPreset,
  onUpdateGuidelines,
  onPlaceImageOnCanvas,
  onPlaceFontOnCanvas,
  onPlaceColorOnCanvas,
  hasSelectedPlaceholder
}: BrandKitModalProps) {
  const [section, setSection] = useState<BrandSectionKey>('all');
  const [query, setQuery] = useState('');
  const [newKitName, setNewKitName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  // Add color form
  const [newColorName, setNewColorName] = useState('Accent');
  const [newColorHex, setNewColorHex] = useState('#e11d48');
  const [newColorRole, setNewColorRole] =
    useState<BrandColorSwatch['role']>('accent');

  // Add font form
  const [newFontLabel, setNewFontLabel] = useState('Promo Headline');
  const [newFontRole, setNewFontRole] =
    useState<BrandFontPreset['role']>('heading');
  const [newFontFamily, setNewFontFamily] = useState(FONT_FAMILIES[0]);
  const [newFontSizePt, setNewFontSizePt] = useState(28);
  const [newFontWeight, setNewFontWeight] =
    useState<BrandFontPreset['fontWeight']>('700');
  const [newFontColor, setNewFontColor] = useState('#0f172a');
  const [newFontSample, setNewFontSample] = useState('FRESHLY PRINTED');

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const graphicsInputRef = useRef<HTMLInputElement | null>(null);
  const photosInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const activeKit = kits.find((k) => k.id === activeKitId) ?? kits[0];
  if (!activeKit) return null;

  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (text: string) =>
    !normalizedQuery || text.toLowerCase().includes(normalizedQuery);

  const showSection = (key: Exclude<BrandSectionKey, 'all'>) =>
    section === 'all' || section === key;

  const filteredLogos = activeKit.logos.filter((a) => matchesQuery(a.name));
  const filteredGraphics = activeKit.graphics.filter((a) => matchesQuery(a.name));
  const filteredPhotos = activeKit.photos.filter((a) => matchesQuery(a.name));
  const filteredColors = activeKit.colors.filter(
    (c) => matchesQuery(c.name) || matchesQuery(c.hex) || matchesQuery(c.role)
  );
  const filteredFonts = activeKit.fonts.filter(
    (f) =>
      matchesQuery(f.label) ||
      matchesQuery(f.sampleText) ||
      matchesQuery(f.fontFamily)
  );

  const renderImageSection = (
    category: BrandImageCategory,
    title: string,
    subtitle: string,
    items: BrandImageAsset[],
    inputRef: React.RefObject<HTMLInputElement | null>,
    icon: React.ReactNode
  ) => (
    <section className="rounded-lg border border-slate-200 bg-white p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-sky-50 text-[#18579b]">
            {icon}
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              {title} ({items.length})
            </h3>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-[#18579b] bg-[#18579b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#103e70]"
        >
          <Upload className="h-3 w-3" />
          Add {title}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void onAddImageAssets(activeKit.id, category, e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      {items.length === 0 ? (
        <div className="rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-[11px] text-slate-500">
          No {title.toLowerCase()} stored in &ldquo;{activeKit.name}&rdquo; yet. Click &ldquo;Add {title}&rdquo; to store reusable assets.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {items.map((asset) => (
            <div
              key={asset.id}
              className="group flex flex-col rounded-md border border-slate-200 bg-slate-50 p-2 hover:border-sky-400"
            >
              <div className="relative flex h-24 items-center justify-center overflow-hidden rounded bg-white p-1">
                <img
                  src={asset.src}
                  alt={asset.name}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="mt-1.5 truncate text-[11px] font-semibold text-slate-800">
                {asset.name}
              </div>
              <div className="text-[10px] text-slate-500">
                {asset.naturalWidth}×{asset.naturalHeight}px
              </div>
              <div className="mt-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onPlaceImageOnCanvas(asset, false);
                    onClose();
                  }}
                  className="flex-1 rounded bg-[#18579b] px-1.5 py-1 text-[10px] font-semibold text-white hover:bg-[#103e70]"
                >
                  Place
                </button>
                {hasSelectedPlaceholder && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlaceImageOnCanvas(asset, true);
                      onClose();
                    }}
                    className="rounded bg-sky-600 px-1.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-700"
                    title="Fill currently selected Photo Layout placer"
                  >
                    Fill Slot
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onRemoveImageAsset(activeKit.id, category, asset.id)
                  }
                  className="rounded border border-slate-300 bg-white p-1 text-slate-500 hover:border-rose-300 hover:text-rose-600"
                  title="Remove from Brand Kit"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-[#f4f6f9] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18579b] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Brand Kit Studio
              </h2>
              <p className="text-[11px] text-slate-500">
                Canva-style Brand Assets: Logos, Colors, Fonts, Graphics &amp; Photos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={activeKit.id}
              onChange={(e) => {
                onSelectKit(e.target.value);
                setRenaming(false);
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
            >
              {kits.map((kit) => (
                <option key={kit.id} value={kit.id}>
                  {kit.name}
                </option>
              ))}
            </select>

            {renaming ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="w-36 rounded border border-sky-400 px-2 py-1 text-xs"
                  placeholder="Kit name"
                />
                <button
                  type="button"
                  onClick={() => {
                    onRenameKit(activeKit.id, renameText);
                    setRenaming(false);
                  }}
                  className="rounded bg-[#18579b] px-2 py-1 text-[11px] font-semibold text-white"
                >
                  Save
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRenameText(activeKit.name);
                  setRenaming(true);
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-slate-50"
                title="Rename active Brand Kit"
              >
                <Pencil className="h-3 w-3" />
                Rename
              </button>
            )}

            <button
              type="button"
              onClick={() => onDuplicateKit(activeKit.id)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-slate-50"
              title="Duplicate Brand Kit"
            >
              <Copy className="h-3 w-3" />
              Duplicate
            </button>

            <button
              type="button"
              disabled={kits.length <= 1}
              onClick={() => onDeleteKit(activeKit.id)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40"
              title="Delete Brand Kit"
            >
              <Trash2 className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="ml-1 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Create New Kit + Category Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {SECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  section === tab.id
                    ? 'bg-[#18579b] text-white'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search brand assets..."
                className="w-40 rounded border border-slate-300 bg-white py-1 pl-7 pr-2 text-[11px]"
              />
            </div>

            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newKitName}
                onChange={(e) => setNewKitName(e.target.value)}
                placeholder="New kit name..."
                className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  onCreateKit(newKitName || `Brand Kit ${kits.length + 1}`);
                  setNewKitName('');
                }}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                <FolderPlus className="h-3 w-3" />
                New Kit
              </button>
            </div>
          </div>
        </div>

        {/* Body Sections */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {showSection('logos') &&
            renderImageSection(
              'logos',
              'Logos',
              'Primary logos, dark/light marks, monograms',
              filteredLogos,
              logoInputRef,
              <Sparkles className="h-4 w-4" />
            )}

          {showSection('colors') && (
            <section className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded bg-rose-50 text-rose-600">
                    <Palette className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Brand Colors ({filteredColors.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Store brand palette swatches, copy hex, or place color blocks
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-slate-300"
                  />
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Swatch name"
                    className="w-28 rounded border border-slate-300 px-2 py-1 text-[11px]"
                  />
                  <select
                    value={newColorRole}
                    onChange={(e) =>
                      setNewColorRole(e.target.value as BrandColorSwatch['role'])
                    }
                    className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                  >
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="accent">Accent</option>
                    <option value="neutral">Neutral</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onAddColorSwatch(activeKit.id, {
                        name: newColorName.trim() || newColorHex,
                        hex: newColorHex,
                        role: newColorRole
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-[#18579b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#103e70]"
                  >
                    <Plus className="h-3 w-3" />
                    Add Color
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                {filteredColors.map((swatch) => (
                  <div
                    key={swatch.id}
                    className="rounded-md border border-slate-200 bg-slate-50 p-2"
                  >
                    <div
                      className="h-12 w-full rounded border border-slate-300"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="mt-1.5 truncate text-[11px] font-semibold text-slate-800">
                      {swatch.name}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span className="font-mono uppercase">{swatch.hex}</span>
                      <span className="capitalize">{swatch.role}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onPlaceColorOnCanvas(swatch);
                          onClose();
                        }}
                        className="flex-1 rounded bg-[#18579b] px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#103e70]"
                      >
                        Place
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(swatch.hex);
                          setCopiedHex(swatch.id);
                          window.setTimeout(() => setCopiedHex(null), 1200);
                        }}
                        className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
                        title="Copy hex"
                      >
                        {copiedHex === swatch.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRemoveColorSwatch(activeKit.id, swatch.id)
                        }
                        className="rounded border border-slate-300 bg-white p-1 text-slate-500 hover:text-rose-600"
                        title="Remove swatch"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {showSection('fonts') && (
            <section className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded bg-violet-50 text-violet-600">
                    <Type className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Brand Fonts &amp; Typography ({filteredFonts.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Heading, subheading, and body styles — stamp onto canvas as crisp PNG text
                    </p>
                  </div>
                </div>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-6">
                <input
                  type="text"
                  value={newFontLabel}
                  onChange={(e) => setNewFontLabel(e.target.value)}
                  placeholder="Preset label"
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                />
                <input
                  type="text"
                  value={newFontSample}
                  onChange={(e) => setNewFontSample(e.target.value)}
                  placeholder="Sample text"
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] sm:col-span-2"
                />
                <select
                  value={newFontFamily}
                  onChange={(e) => setNewFontFamily(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                >
                  {FONT_FAMILIES.map((ff) => (
                    <option key={ff} value={ff}>
                      {ff.split(',')[0]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <select
                    value={newFontRole}
                    onChange={(e) =>
                      setNewFontRole(e.target.value as BrandFontPreset['role'])
                    }
                    className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                  >
                    <option value="heading">Heading</option>
                    <option value="subheading">Subheading</option>
                    <option value="body">Body</option>
                  </select>
                  <input
                    type="number"
                    min={10}
                    max={96}
                    value={newFontSizePt}
                    onChange={(e) =>
                      setNewFontSizePt(Number(e.target.value) || 24)
                    }
                    className="w-14 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={newFontColor}
                    onChange={(e) => setNewFontColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-slate-300"
                  />
                  <select
                    value={newFontWeight}
                    onChange={(e) =>
                      setNewFontWeight(
                        e.target.value as BrandFontPreset['fontWeight']
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                  >
                    <option value="400">400</option>
                    <option value="600">600</option>
                    <option value="700">700</option>
                    <option value="800">800</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onAddFontPreset(activeKit.id, {
                        label: newFontLabel.trim() || 'Text Style',
                        role: newFontRole,
                        fontFamily: newFontFamily,
                        fontSizePt: newFontSizePt,
                        fontWeight: newFontWeight,
                        colorHex: newFontColor,
                        sampleText: newFontSample.trim() || 'BRAND TEXT'
                      })
                    }
                    className="flex-1 rounded bg-[#18579b] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#103e70]"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {filteredFonts.map((font) => (
                  <div
                    key={font.id}
                    className="flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span className="font-semibold uppercase text-violet-700">
                          {font.role} • {font.fontSizePt}pt
                        </span>
                        <span>{font.fontFamily.split(',')[0]}</span>
                      </div>
                      <div
                        className="mt-1.5 truncate rounded bg-white px-2 py-2"
                        style={{
                          fontFamily: font.fontFamily,
                          fontWeight: Number(font.fontWeight),
                          color: font.colorHex,
                          fontSize: `${Math.min(22, Math.max(12, font.fontSizePt * 0.65))}px`
                        }}
                      >
                        {font.sampleText}
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onPlaceFontOnCanvas(font);
                          onClose();
                        }}
                        className="flex-1 rounded bg-[#18579b] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#103e70]"
                      >
                        Add Text to Canvas
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRemoveFontPreset(activeKit.id, font.id)
                        }
                        className="rounded border border-slate-300 bg-white p-1 text-slate-500 hover:text-rose-600"
                        title="Remove font style"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {showSection('graphics') &&
            renderImageSection(
              'graphics',
              'Brand Graphics',
              'Stickers, badges, icons, QR stamps, watermarks',
              filteredGraphics,
              graphicsInputRef,
              <Shapes className="h-4 w-4" />
            )}

          {showSection('photos') &&
            renderImageSection(
              'photos',
              'Brand Photos',
              'Product photography & hero shots for Photo Layouts',
              filteredPhotos,
              photosInputRef,
              <ImageIcon className="h-4 w-4" />
            )}

          {showSection('guidelines') && (
            <section className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded bg-amber-50 text-amber-600">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Brand Guidelines &amp; Print Notes
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tagline, color usage rules, and DTF/Epson print instructions
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Brand Tagline
                  </span>
                  <input
                    type="text"
                    value={activeKit.tagline}
                    onChange={(e) =>
                      onUpdateGuidelines(activeKit.id, {
                        tagline: e.target.value
                      })
                    }
                    placeholder="e.g. Premium Custom Apparel & Packaging"
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Guidelines &amp; Print Rules
                  </span>
                  <textarea
                    rows={3}
                    value={activeKit.guidelines}
                    onChange={(e) =>
                      onUpdateGuidelines(activeKit.id, {
                        guidelines: e.target.value
                      })
                    }
                    placeholder="Record logo clear space, white underbase choke rules, or paper settings..."
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
