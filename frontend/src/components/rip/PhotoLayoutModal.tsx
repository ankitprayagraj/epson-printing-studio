'use client';

import { ImagePlus, LayoutGrid, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  PHOTO_LAYOUT_PRESETS,
  type PhotoLayoutCategory,
  type PhotoLayoutPreset
} from '@/lib/rip/photoLayouts';

interface PhotoLayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasCanvasArtworks: boolean;
  onApplyLayout: (options: {
    preset: PhotoLayoutPreset;
    marginMm: number;
    gapMm: number;
    uploadedFiles?: FileList;
    replaceExisting: boolean;
    lockPlacers: boolean;
    createEmptyPlacers: boolean;
  }) => void;
}

const CATEGORIES: ReadonlyArray<{
  id: 'all' | PhotoLayoutCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Layouts' },
  { id: '2-slot', label: '2 Photos' },
  { id: '3-slot', label: '3 Photos' },
  { id: '4-slot', label: '4 Photos' },
  { id: 'multi-grid', label: 'Multi-Grid (5–16)' },
  { id: 'checkerboard', label: 'Checkerboard' }
];

export function PhotoLayoutModal({
  isOpen,
  onClose,
  hasCanvasArtworks,
  onApplyLayout
}: PhotoLayoutModalProps) {
  const [category, setCategory] = useState<'all' | PhotoLayoutCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(
    PHOTO_LAYOUT_PRESETS[6].id
  );
  const [marginMm, setMarginMm] = useState<number>(8);
  const [gapMm, setGapMm] = useState<number>(4);
  const [replaceExisting, setReplaceExisting] = useState<boolean>(true);
  const [lockPlacers, setLockPlacers] = useState<boolean>(true);
  const [createEmptyPlacers, setCreateEmptyPlacers] = useState<boolean>(true);
  const [pendingFiles, setPendingFiles] = useState<FileList | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const filteredPresets =
    category === 'all'
      ? PHOTO_LAYOUT_PRESETS
      : PHOTO_LAYOUT_PRESETS.filter((p) => p.category === category);

  const selectedPreset =
    PHOTO_LAYOUT_PRESETS.find((p) => p.id === selectedId) ??
    PHOTO_LAYOUT_PRESETS[0];

  const handleApply = () => {
    onApplyLayout({
      preset: selectedPreset,
      marginMm,
      gapMm,
      uploadedFiles: pendingFiles ?? undefined,
      replaceExisting,
      lockPlacers,
      createEmptyPlacers: !pendingFiles && createEmptyPlacers
    });
    setPendingFiles(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            setPendingFiles(e.target.files);
          }
        }}
      />

      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-300 bg-[#f1f4f8] text-xs text-slate-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-300 bg-[#e6ebf1] px-4 py-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <LayoutGrid className="h-4 w-4 text-[#18579b]" />
            Photo Layout Gallery ({filteredPresets.length} Templates)
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Spacing Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  category === cat.id
                    ? 'bg-[#18579b] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5">
              <span className="font-medium text-slate-600">Margin (mm):</span>
              <input
                type="number"
                min={0}
                max={30}
                step={1}
                value={marginMm}
                onChange={(e) =>
                  setMarginMm(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-14 rounded border border-slate-300 px-1.5 py-0.5 font-mono"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span className="font-medium text-slate-600">Gap (mm):</span>
              <input
                type="number"
                min={0}
                max={25}
                step={1}
                value={gapMm}
                onChange={(e) =>
                  setGapMm(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-14 rounded border border-slate-300 px-1.5 py-0.5 font-mono"
              />
            </label>
          </div>
        </div>

        {/* Visual Collage Grid (Epson Photo+ Style) */}
        <div className="flex-1 overflow-y-auto bg-[#d1d5db] p-4">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {filteredPresets.map((preset) => {
              const isSelected = preset.id === selectedPreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedId(preset.id)}
                  className={`flex flex-col items-center rounded border bg-white p-2 shadow-sm transition-all ${
                    isSelected
                      ? 'border-[#18579b] ring-2 ring-[#18579b]'
                      : 'border-slate-300 hover:border-slate-500'
                  }`}
                >
                  <svg
                    viewBox="0 0 100 136"
                    className="h-28 w-20 border border-slate-300 bg-white"
                  >
                    {preset.slots.map((slot, idx) => (
                      <rect
                        key={idx}
                        x={slot.x * 92 + 4 + (slot.x > 0 ? 1.5 : 0)}
                        y={slot.y * 128 + 4 + (slot.y > 0 ? 1.5 : 0)}
                        width={Math.max(
                          4,
                          slot.w * 92 - (slot.x > 0 ? 1.5 : 0) - (slot.x + slot.w < 0.99 ? 1.5 : 0)
                        )}
                        height={Math.max(
                          4,
                          slot.h * 128 - (slot.y > 0 ? 1.5 : 0) - (slot.y + slot.h < 0.99 ? 1.5 : 0)
                        )}
                        fill={isSelected ? '#93c5fd' : '#d1d5db'}
                      />
                    ))}
                  </svg>
                  <span className="mt-1.5 line-clamp-1 text-[10px] font-semibold text-slate-700">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[#18579b]" />
              {pendingFiles
                ? `${pendingFiles.length} Photo(s) Selected`
                : 'Pick Photos (Optional)'}
            </button>
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={lockPlacers}
                onChange={(e) => setLockPlacers(e.target.checked)}
              />
              Lock each image placer
            </label>
            {!pendingFiles && (
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={createEmptyPlacers}
                  onChange={(e) => setCreateEmptyPlacers(e.target.checked)}
                />
                Create empty Canva placers
              </label>
            )}
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
              />
              Replace existing layers
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pendingFiles && !hasCanvasArtworks && !createEmptyPlacers}
              onClick={handleApply}
              className="rounded bg-[#18579b] px-4 py-1.5 font-semibold text-white hover:bg-[#103e70] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {!pendingFiles && createEmptyPlacers
                ? `Place ${selectedPreset.slots.length} Locked Placers`
                : `Apply Photo Layout (${selectedPreset.slots.length} Slots)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
