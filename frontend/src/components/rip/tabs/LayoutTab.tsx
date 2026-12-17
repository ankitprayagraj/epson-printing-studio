'use client';

import {
  computeEffectiveDpi,
  formatUnitValue,
  mmToUnit,
  unitToMm
} from '@/lib/rip/paperSizes';
import type {
  ArtworkItem,
  LayoutSettings,
  PrinterTabSettings,
  UnitSystem
} from '@/lib/rip/types';

interface LayoutTabProps {
  selectedArtwork: ArtworkItem | null;
  unit: UnitSystem;
  layout: LayoutSettings;
  printer: PrinterTabSettings;
  mediaWidthMm: number;
  mediaHeightMm: number;
  onUpdateArtwork: (patch: Partial<ArtworkItem>) => void;
  onUpdateLayout: (patch: Partial<LayoutSettings>) => void;
  onCenterH: () => void;
  onCenterV: () => void;
  onFitToMargins: () => void;
  onResetOriginalSize: () => void;
  onAutoTile: () => void;
}

export function LayoutTab({
  selectedArtwork,
  unit,
  layout,
  printer,
  mediaWidthMm,
  mediaHeightMm,
  onUpdateArtwork,
  onUpdateLayout,
  onCenterH,
  onCenterV,
  onFitToMargins,
  onResetOriginalSize,
  onAutoTile
}: LayoutTabProps) {
  const effectiveDpi = selectedArtwork ? computeEffectiveDpi(selectedArtwork) : 0;

  const updateDimension = (axis: 'widthMm' | 'heightMm', rawValue: number) => {
    if (!selectedArtwork || !Number.isFinite(rawValue)) return;
    const mm = Math.max(5, unitToMm(rawValue, unit));

    if (!selectedArtwork.lockAspect) {
      onUpdateArtwork({ [axis]: Number(mm.toFixed(2)) });
      return;
    }

    const ratio = selectedArtwork.widthMm / Math.max(1, selectedArtwork.heightMm);
    if (axis === 'widthMm') {
      onUpdateArtwork({
        widthMm: Number(mm.toFixed(2)),
        heightMm: Number((mm / ratio).toFixed(2))
      });
    } else {
      onUpdateArtwork({
        heightMm: Number(mm.toFixed(2)),
        widthMm: Number((mm * ratio).toFixed(2))
      });
    }
  };

  const updateCoord = (axis: 'xMm' | 'yMm', rawValue: number) => {
    if (!selectedArtwork || !Number.isFinite(rawValue)) return;
    const mm = unitToMm(rawValue, unit);
    onUpdateArtwork({ [axis]: Number(mm.toFixed(2)) });
  };

  return (
    <div className="space-y-4 text-xs text-slate-800">
      {/* Media Info Summary */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-1.5 font-semibold text-[#18579b]">
          Media Platen Size ({unit})
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-700">
          <div className="rounded bg-slate-100 px-2 py-1">
            W: {formatUnitValue(mediaWidthMm, unit)} {unit}
          </div>
          <div className="rounded bg-slate-100 px-2 py-1">
            H: {formatUnitValue(mediaHeightMm, unit)} {unit}
          </div>
        </div>
        {printer.paperType === 'pt_roll' && (
          <label className="mt-2 flex items-center justify-between gap-2">
            <span className="font-medium text-slate-700">Roll Length ({unit}):</span>
            <input
              type="number"
              step="1"
              min={50}
              value={Number(mmToUnit(layout.customRollLengthMm, unit).toFixed(2))}
              onChange={(e) =>
                onUpdateLayout({
                  customRollLengthMm: Math.max(
                    50,
                    unitToMm(Number(e.target.value) || 300, unit)
                  )
                })
              }
              className="w-24 rounded border border-slate-300 px-2 py-1 font-mono"
            />
          </label>
        )}
      </section>

      {/* Selected Image Position & Size */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-semibold text-[#18579b]">Image Placement & Scale</span>
          {selectedArtwork && (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                effectiveDpi >= 200
                  ? 'bg-emerald-100 text-emerald-800'
                  : effectiveDpi >= 120
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
              }`}
            >
              {effectiveDpi} DPI
            </span>
          )}
        </div>

        {!selectedArtwork ? (
          <p className="text-[11px] text-slate-500">
            Select or upload an artwork on the platen to adjust coordinates, size, and mirror.
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  X Position ({unit})
                </span>
                <input
                  type="number"
                  step={unit === 'mm' ? 1 : 0.1}
                  value={Number(mmToUnit(selectedArtwork.xMm, unit).toFixed(2))}
                  onChange={(e) => updateCoord('xMm', Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Y Position ({unit})
                </span>
                <input
                  type="number"
                  step={unit === 'mm' ? 1 : 0.1}
                  value={Number(mmToUnit(selectedArtwork.yMm, unit).toFixed(2))}
                  onChange={(e) => updateCoord('yMm', Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Width ({unit})
                </span>
                <input
                  type="number"
                  step={unit === 'mm' ? 1 : 0.1}
                  value={Number(mmToUnit(selectedArtwork.widthMm, unit).toFixed(2))}
                  onChange={(e) => updateDimension('widthMm', Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Height ({unit})
                </span>
                <input
                  type="number"
                  step={unit === 'mm' ? 1 : 0.1}
                  value={Number(mmToUnit(selectedArtwork.heightMm, unit).toFixed(2))}
                  onChange={(e) => updateDimension('heightMm', Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={selectedArtwork.lockAspect}
                onChange={(e) => onUpdateArtwork({ lockAspect: e.target.checked })}
              />
              Lock Proportions (Keep Aspect Ratio)
            </label>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={onCenterH}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-medium hover:bg-slate-100"
              >
                Center H
              </button>
              <button
                type="button"
                onClick={onCenterV}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-medium hover:bg-slate-100"
              >
                Center V
              </button>
              <button
                type="button"
                onClick={onFitToMargins}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-medium hover:bg-slate-100"
              >
                Fit Margins
              </button>
              <button
                type="button"
                onClick={onResetOriginalSize}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-medium hover:bg-slate-100"
              >
                300 DPI Size
              </button>
            </div>

            {/* Orientation & DTF Mirror */}
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-600">Rotate:</span>
                <div className="inline-flex rounded border border-slate-300">
                  {([0, 90, 180, 270] as const).map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => onUpdateArtwork({ rotationDeg: deg })}
                      className={`px-2 py-0.5 font-mono text-[11px] ${
                        selectedArtwork.rotationDeg === deg
                          ? 'bg-[#18579b] text-white'
                          : 'bg-white hover:bg-slate-100'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-medium">
                  <input
                    type="checkbox"
                    checked={selectedArtwork.mirrorX}
                    onChange={(e) => onUpdateArtwork({ mirrorX: e.target.checked })}
                  />
                  Mirror H (DTF)
                </label>
                <label className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-medium">
                  <input
                    type="checkbox"
                    checked={selectedArtwork.mirrorY}
                    onChange={(e) => onUpdateArtwork({ mirrorY: e.target.checked })}
                  />
                  Flip Vertical
                </label>
              </div>
              {selectedArtwork.cropState && !selectedArtwork.isPlaceholder && (
                <div className="mt-2 rounded border border-sky-200 bg-sky-50/70 p-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-sky-900">
                      Image Inside Placer (Crop &amp; Scale)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateArtwork({
                          cropState: { scale: 1, offsetX: 0, offsetY: 0 }
                        })
                      }
                      className="rounded border border-sky-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      Reset Crop Fit
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block">
                      <div className="flex justify-between text-[10px] text-slate-600">
                        <span>Scale</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {Math.round(selectedArtwork.cropState.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={400}
                        step={5}
                        value={Math.round(selectedArtwork.cropState.scale * 100)}
                        onChange={(e) =>
                          onUpdateArtwork({
                            cropState: {
                              ...selectedArtwork.cropState!,
                              scale: Number((Number(e.target.value) / 100).toFixed(2))
                            }
                          })
                        }
                        className="mt-0.5 w-full accent-sky-600"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <div className="flex justify-between text-[10px] text-slate-600">
                          <span>Pan X</span>
                          <span className="font-mono">
                            {Math.round(selectedArtwork.cropState.offsetX * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={2}
                          value={Math.round(selectedArtwork.cropState.offsetX * 100)}
                          onChange={(e) =>
                            onUpdateArtwork({
                              cropState: {
                                ...selectedArtwork.cropState!,
                                offsetX: Number((Number(e.target.value) / 100).toFixed(2))
                              }
                            })
                          }
                          className="mt-0.5 w-full accent-sky-600"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-[10px] text-slate-600">
                          <span>Pan Y</span>
                          <span className="font-mono">
                            {Math.round(selectedArtwork.cropState.offsetY * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={2}
                          value={Math.round(selectedArtwork.cropState.offsetY * 100)}
                          onChange={(e) =>
                            onUpdateArtwork({
                              cropState: {
                                ...selectedArtwork.cropState!,
                                offsetY: Number((Number(e.target.value) / 100).toFixed(2))
                              }
                            })
                          }
                          className="mt-0.5 w-full accent-sky-600"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Multi-Image Tile / Repeat Pattern (AcroRIP V11) */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-2 font-semibold text-[#18579b]">
          Multi-Image Repeat / Nesting
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="block text-[11px] text-slate-600">Rows</span>
            <input
              type="number"
              min={1}
              max={15}
              value={layout.tileRows}
              onChange={(e) =>
                onUpdateLayout({ tileRows: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] text-slate-600">Columns</span>
            <input
              type="number"
              min={1}
              max={15}
              value={layout.tileCols}
              onChange={(e) =>
                onUpdateLayout({ tileCols: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] text-slate-600">Gap X ({unit})</span>
            <input
              type="number"
              min={0}
              step={1}
              value={Number(mmToUnit(layout.tileGapXMm, unit).toFixed(2))}
              onChange={(e) =>
                onUpdateLayout({
                  tileGapXMm: Math.max(0, unitToMm(Number(e.target.value) || 0, unit))
                })
              }
              className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] text-slate-600">Gap Y ({unit})</span>
            <input
              type="number"
              min={0}
              step={1}
              value={Number(mmToUnit(layout.tileGapYMm, unit).toFixed(2))}
              onChange={(e) =>
                onUpdateLayout({
                  tileGapYMm: Math.max(0, unitToMm(Number(e.target.value) || 0, unit))
                })
              }
              className="w-full rounded border border-slate-300 px-2 py-1 font-mono"
            />
          </label>
        </div>
        <button
          type="button"
          disabled={!selectedArtwork}
          onClick={onAutoTile}
          className="mt-2.5 w-full rounded bg-slate-700 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Duplicate Pattern Across Sheet
        </button>
      </section>

      {/* Margins & Check Paper Size */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-2 font-semibold text-[#18579b]">
          Print Margins ({unit})
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['marginTopMm', 'Top'],
              ['marginBottomMm', 'Bottom'],
              ['marginLeftMm', 'Left'],
              ['marginRightMm', 'Right']
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-1">
              <span className="text-[11px] text-slate-600">{label}</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={Number(mmToUnit(layout[key], unit).toFixed(2))}
                onChange={(e) =>
                  onUpdateLayout({
                    [key]: Math.max(0, unitToMm(Number(e.target.value) || 0, unit))
                  })
                }
                className="w-20 rounded border border-slate-300 px-2 py-0.5 font-mono"
              />
            </label>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={layout.checkPaperSize}
            onChange={(e) => onUpdateLayout({ checkPaperSize: e.target.checked })}
          />
          Check Paper Size Boundaries (AcroRIP Safe Bounds)
        </label>
      </section>
    </div>
  );
}
