'use client';

import {
  BookmarkPlus,
  Download,
  FolderOpen,
  Keyboard,
  LayoutGrid,
  Layers,
  Printer,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  Wifi,
  WifiOff,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import type {
  EpsonAuthStatus,
  EpsonDeviceInfo,
  ExportFormat,
  SubstrateMode,
  UnitSystem,
  ViewChannelMode
} from '@/lib/rip/types';

interface RipTopToolbarProps {
  unit: UnitSystem;
  onUnitChange: (unit: UnitSystem) => void;
  viewMode: ViewChannelMode;
  onViewModeChange: (mode: ViewChannelMode) => void;
  substrate: SubstrateMode;
  onSubstrateChange: (substrate: SubstrateMode) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitZoom: () => void;
  copies: number;
  onCopiesChange: (copies: number) => void;
  onOpenFiles: () => void;
  onLoadSampleArtwork: () => void;
  onExportPreset: () => void;
  onImportPreset: () => void;
  onResetWorkspace: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenShortcuts: () => void;
  templateCount: number;
  onOpenTemplates: () => void;
  brandKitCount: number;
  onOpenBrandKit: () => void;
  onOpenPhotoLayout: () => void;
  onOpenConnectModal: () => void;
  onExportFormat: (format: ExportFormat) => void;
  onPrintNow: () => void;
  isPrinting: boolean;
  hasArtworks: boolean;
  authStatus: EpsonAuthStatus | null;
  deviceInfo: EpsonDeviceInfo | null;
}

export function RipTopToolbar({
  unit,
  onUnitChange,
  viewMode,
  onViewModeChange,
  substrate,
  onSubstrateChange,
  zoom,
  onZoomChange,
  onFitZoom,
  copies,
  onCopiesChange,
  onOpenFiles,
  onLoadSampleArtwork,
  onExportPreset,
  onImportPreset,
  onResetWorkspace,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenShortcuts,
  templateCount,
  onOpenTemplates,
  brandKitCount,
  onOpenBrandKit,
  onOpenPhotoLayout,
  onOpenConnectModal,
  onExportFormat,
  onPrintNow,
  isPrinting,
  hasArtworks,
  authStatus,
  deviceInfo
}: RipTopToolbarProps) {
  const isAuthenticated = Boolean(authStatus?.deviceAuth?.authenticated);

  return (
    <header className="border-b border-[#b9c4d4] bg-[#e6ebf1] text-slate-800">
      {/* Top Feature Menu Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfd7e3] bg-[#edf1f6] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded bg-[#18579b] px-2.5 py-1 font-semibold tracking-tight text-white">
            <Layers className="h-3.5 w-3.5" />
            <span>AcroRIP Web Studio</span>
          </div>

          {/* File & Presets */}
          <div className="flex items-center gap-1 border-l border-slate-300 pl-2">
            <button
              type="button"
              onClick={onOpenFiles}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-50"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#18579b]" />
              Open Image / PSD
            </button>
            <button
              type="button"
              onClick={onLoadSampleArtwork}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Sample Art
            </button>
            <button
              type="button"
              onClick={onImportPreset}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50"
              title="Import RIP settings preset JSON"
            >
              <Upload className="h-3.5 w-3.5 text-slate-600" />
              Import
            </button>
            <button
              type="button"
              onClick={onExportPreset}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50"
              title="Export RIP settings preset JSON"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              Export
            </button>
          </div>

          {/* Design Studios */}
          <div className="flex items-center gap-1 border-l border-slate-300 pl-2">
            <button
              type="button"
              onClick={onOpenPhotoLayout}
              className="inline-flex items-center gap-1 rounded border border-sky-300 bg-sky-50 px-2 py-1 font-semibold text-[#18579b] hover:bg-sky-100"
              title="Epson Photo+ Collage & Photo Grid Layouts"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Photo Layout
            </button>
            <button
              type="button"
              onClick={onOpenBrandKit}
              className="inline-flex items-center gap-1 rounded border border-violet-300 bg-violet-50 px-2 py-1 font-semibold text-violet-800 hover:bg-violet-100"
              title="Canva-style Brand Kit (Logos, Colors, Fonts, Graphics, Photos)"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Brand Kit ({brandKitCount})
            </button>
            <button
              type="button"
              onClick={onOpenTemplates}
              className="inline-flex items-center gap-1 rounded border border-[#18579b]/40 bg-blue-50 px-2 py-1 font-semibold text-[#18579b] hover:bg-blue-100"
              title="Save, Load, Duplicate, and Rename Work Templates"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Templates ({templateCount})
            </button>
          </div>
        </div>

        {/* History, Reset & Help */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            title="Undo (Cmd/Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            title="Redo (Cmd/Ctrl+Shift+Z)"
          >
            <Redo2 className="h-3.5 w-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50"
            title="Reset Layout, Color, and White settings"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
            Reset
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50"
            title="Keyboard Shortcuts (?)"
          >
            <Keyboard className="h-3.5 w-3.5 text-[#18579b]" />
            Shortcuts
          </button>
        </div>
      </div>

      {/* Main workstation action ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* View Channel Switcher (AcroRIP View / View White) */}
          <div className="flex items-center gap-1">
            <span className="font-semibold text-slate-600">View:</span>
            <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white">
              {(
                [
                  { id: 'combined', label: 'Combined' },
                  { id: 'color', label: 'Color Only' },
                  { id: 'white', label: 'View White' }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onViewModeChange(item.id)}
                  className={`px-2.5 py-1 font-medium transition-colors ${
                    viewMode === item.id
                      ? 'bg-[#18579b] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Substrate Platen Preview */}
          <label className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-600">Platen:</span>
            <select
              value={substrate}
              onChange={(e) => onSubstrateChange(e.target.value as SubstrateMode)}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
            >
              <option value="dtf-film">DTF Transparent Film</option>
              <option value="black-garment">Black Garment (DTG/DTF)</option>
              <option value="white-garment">White Garment / Paper</option>
              <option value="uv-clear">UV Flatbed Grid</option>
            </select>
          </label>

          {/* Measurement Units */}
          <div className="flex items-center gap-1">
            <span className="font-semibold text-slate-600">Units:</span>
            <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white">
              {(['mm', 'cm', 'inch'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUnitChange(u)}
                  className={`px-2 py-1 uppercase ${
                    unit === u
                      ? 'bg-slate-700 font-semibold text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.25, Number((zoom - 0.15).toFixed(2))))}
              className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onFitZoom}
              className="min-w-[54px] rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] font-semibold hover:bg-slate-100"
              title="Fit page in viewport"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(2.5, Number((zoom + 0.15).toFixed(2))))}
              className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Printer Connection + Quick Copies + RIP & PRINT */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenConnectModal}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-medium transition-colors ${
              isAuthenticated
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            {isAuthenticated ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span>
              {isAuthenticated
                ? deviceInfo?.productName || 'Epson Connected'
                : 'Connect Printer'}
            </span>
          </button>

          <label className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5">
            <span className="font-medium text-slate-600">Copies:</span>
            <input
              type="number"
              min={1}
              max={99}
              value={copies}
              onChange={(e) =>
                onCopiesChange(
                  Math.max(1, Math.min(99, Number(e.target.value) || 1))
                )
              }
              className="w-11 bg-transparent py-0.5 text-center font-mono font-semibold text-slate-900 focus:outline-none"
            />
          </label>

          <select
            aria-label="Direct Export Format"
            disabled={!hasArtworks}
            value=""
            onChange={(e) => {
              const fmt = e.target.value as ExportFormat;
              if (fmt) onExportFormat(fmt);
            }}
            className="rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="" disabled>
              Export As...
            </option>
            <option value="pdf">Export PDF</option>
            <option value="jpeg">Export JPEG</option>
            <option value="png">Export PNG</option>
            <option value="svg">Export SVG</option>
            <option value="psd">Export PSD (Layered)</option>
          </select>

          <button
            type="button"
            onClick={onPrintNow}
            disabled={isPrinting || !hasArtworks}
            className="inline-flex items-center gap-1.5 rounded bg-[#18579b] px-3.5 py-1.5 font-semibold text-white shadow-sm transition-colors hover:bg-[#103e70] disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            <Printer className="h-4 w-4" />
            <span>{isPrinting ? 'RIP & Sending...' : 'RIP & PRINT'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
