'use client';

import { Download, RefreshCw, Wrench } from 'lucide-react';
import {
  ACRORIP_DRIVER_PRESETS,
  EPSON_PAPER_SIZES,
  PAPER_SOURCE_OPTIONS,
  PAPER_TYPE_OPTIONS
} from '@/lib/rip/paperSizes';
import type {
  ColorModeCode,
  DirectPrintFormat,
  DoubleSidedCode,
  EpsonCapabilitiesResponse,
  EpsonDeviceInfo,
  ExportFormat,
  PaperSizeCode,
  PaperSourceCode,
  PaperTypeCode,
  PrintModeCode,
  PrintQualityCode,
  PrinterTabSettings,
  RipChannelRole
} from '@/lib/rip/types';

interface PrinterTabProps {
  printer: PrinterTabSettings;
  deviceInfo: EpsonDeviceInfo | null;
  capabilities: EpsonCapabilitiesResponse | null;
  isSyncingCapabilities: boolean;
  onUpdatePrinter: (patch: Partial<PrinterTabSettings>) => void;
  onSyncCapabilities: () => void;
  onApplyDeviceDefaults: () => void;
  onPrintNozzleCheck: () => void;
  onExportFormat: (format: ExportFormat | 'white-mask') => void;
}

const CHANNEL_ROLES: readonly RipChannelRole[] = [
  'C',
  'M',
  'Y',
  'K',
  'W1',
  'W2',
  'W3',
  'W4',
  'OFF'
];

export function PrinterTab({
  printer,
  deviceInfo,
  capabilities,
  isSyncingCapabilities,
  onUpdatePrinter,
  onSyncCapabilities,
  onApplyDeviceDefaults,
  onPrintNozzleCheck,
  onExportFormat
}: PrinterTabProps) {
  const supportedPaperSizes = new Set(
    capabilities?.paperSizes?.map((p) => p.paperSize) ?? []
  );

  const selectedPreset = ACRORIP_DRIVER_PRESETS.find(
    (p) => p.id === printer.driverPresetId
  );

  const handleDriverChange = (presetId: string) => {
    const preset = ACRORIP_DRIVER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onUpdatePrinter({
      driverPresetId: preset.id,
      paperSize: preset.defaultPaperSize,
      channelMap: [...preset.defaultChannels],
      paperCut: preset.supportsPaperCut ? printer.paperCut : false
    });
  };

  const handleChannelChange = (index: number, nextRole: RipChannelRole) => {
    const nextMap = [...printer.channelMap];
    nextMap[index] = nextRole;
    onUpdatePrinter({ channelMap: nextMap });
  };

  return (
    <div className="space-y-4 text-xs text-slate-800">
      {/* Hardware / Epson Connect V2 Interface Status */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-semibold text-[#18579b]">
            Epson Connect V2 Common Printer
          </span>
          <button
            type="button"
            onClick={onSyncCapabilities}
            disabled={isSyncingCapabilities}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium hover:bg-slate-100"
          >
            <RefreshCw
              className={`h-3 w-3 ${isSyncingCapabilities ? 'animate-spin' : ''}`}
            />
            Sync Caps
          </button>
        </div>

        <div className="space-y-1 text-[11px] text-slate-600">
          <div>
            Device:{' '}
            <strong className="text-slate-900">
              {deviceInfo?.productName || 'Not synced yet (Connect OAuth)'}
            </strong>
          </div>
          {deviceInfo && (
            <div>
              Serial: <span className="font-mono">{deviceInfo.serialNumber}</span> •{' '}
              <span
                className={
                  deviceInfo.connected ? 'font-semibold text-emerald-700' : 'text-rose-700'
                }
              >
                {deviceInfo.connected ? 'Online' : 'Offline'}
              </span>
            </div>
          )}
        </div>

        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={onApplyDeviceDefaults}
            className="flex-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
          >
            Load Printer Defaults
          </button>
        </div>
      </section>

      {/* Epson Connect V2 Print Settings */}
      <section className="space-y-2 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          Media & Epson Print Settings
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">Print Mode</span>
          <select
            value={printer.printMode}
            onChange={(e) =>
              onUpdatePrinter({ printMode: e.target.value as PrintModeCode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="document">document (PNG / PDF / Office)</option>
            <option value="photo">photo (High-Res JPEG Image)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Paper / Film Size (Appendix B)
          </span>
          <select
            value={printer.paperSize}
            onChange={(e) =>
              onUpdatePrinter({ paperSize: e.target.value as PaperSizeCode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            {EPSON_PAPER_SIZES.map((spec) => {
              const supportedTag =
                supportedPaperSizes.size > 0
                  ? supportedPaperSizes.has(spec.code)
                    ? ' ✓'
                    : ' (unlisted)'
                  : '';
              return (
                <option key={spec.code} value={spec.code}>
                  {spec.label}
                  {supportedTag}
                </option>
              );
            })}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Media Type (Appendix C)
          </span>
          <select
            value={printer.paperType}
            onChange={(e) =>
              onUpdatePrinter({ paperType: e.target.value as PaperTypeCode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            {PAPER_TYPE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Paper Feed / Source (Appendix D)
          </span>
          <select
            value={printer.paperSource}
            onChange={(e) =>
              onUpdatePrinter({ paperSource: e.target.value as PaperSourceCode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            {PAPER_SOURCE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">Quality</span>
            <select
              value={printer.printQuality}
              onChange={(e) =>
                onUpdatePrinter({
                  printQuality: e.target.value as PrintQualityCode
                })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="draft">Draft (Fast)</option>
              <option value="normal">Normal</option>
              <option value="high">High (Clear)</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">Color</span>
            <select
              value={printer.colorMode}
              onChange={(e) =>
                onUpdatePrinter({ colorMode: e.target.value as ColorModeCode })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="color">Color</option>
              <option value="mono">Monochrome</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">Duplex</span>
            <select
              value={printer.doubleSided}
              onChange={(e) =>
                onUpdatePrinter({
                  doubleSided: e.target.value as DoubleSidedCode
                })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="none">One Side</option>
              <option value="long">Long Edge</option>
              <option value="short">Short Edge</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">RIP DPI</span>
            <select
              value={printer.exportDpi}
              onChange={(e) =>
                onUpdatePrinter({
                  exportDpi: Number(e.target.value) as 150 | 300 | 600
                })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value={150}>150 DPI (Fast)</option>
              <option value={300}>300 DPI (Sharp)</option>
              <option value={600}>600 DPI (Ultra)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={printer.borderless}
              onChange={(e) => onUpdatePrinter({ borderless: e.target.checked })}
            />
            Borderless
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={printer.collate}
              onChange={(e) => onUpdatePrinter({ collate: e.target.checked })}
            />
            Collate Copies
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={printer.reverseOrder}
              onChange={(e) => onUpdatePrinter({ reverseOrder: e.target.checked })}
            />
            Reverse Order
          </label>
        </div>
      </section>

      {/* AcroRIP Driver Profile, Channel Substitution & RIP Boost */}
      <section className="space-y-2 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          AcroRIP Head Profile & Channels
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Driver Preset
          </span>
          <select
            value={printer.driverPresetId}
            onChange={(e) => handleDriverChange(e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            {ACRORIP_DRIVER_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>

        {/* Custom Channel Setup (AcroRIP V10.5/V11 Clogged Nozzle Substitution) */}
        <div>
          <div className="mb-1 text-[11px] font-medium text-slate-600">
            Custom Channel Mapping (Substitution)
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {printer.channelMap.map((role, index) => (
              <label
                key={index}
                className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px]"
              >
                <span className="font-mono font-semibold text-slate-500">
                  CH{index + 1}
                </span>
                <select
                  value={role}
                  onChange={(e) =>
                    handleChannelChange(index, e.target.value as RipChannelRole)
                  }
                  className="bg-transparent font-mono font-bold text-slate-900 focus:outline-none"
                >
                  {CHANNEL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">
              Direct Print Format
            </span>
            <select
              value={printer.directPrintFormat}
              onChange={(e) =>
                onUpdatePrinter({
                  directPrintFormat: e.target.value as DirectPrintFormat
                })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="png">PNG (Lossless)</option>
              <option value="pdf">PDF (1:1 mm Sheet)</option>
              <option value="jpeg">JPEG (Photo)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600">
              Cloud Print Pass Output
            </span>
            <select
              value={printer.printPassMode}
              onChange={(e) =>
                onUpdatePrinter({
                  printPassMode: e.target.value as 'composite' | 'two-pass'
                })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="composite">One-Pass Composite</option>
              <option value="two-pass">2-Pass (White + Color)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={printer.ripBoost}
              onChange={(e) => onUpdatePrinter({ ripBoost: e.target.checked })}
            />
            RIP Boost™ Speed
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={printer.paperCut}
              disabled={!selectedPreset?.supportsPaperCut}
              onChange={(e) => onUpdatePrinter({ paperCut: e.target.checked })}
            />
            Auto Paper Cut
          </label>
        </div>

        <label className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-600">UV Wave Feature:</span>
          <select
            value={printer.waveMode}
            onChange={(e) =>
              onUpdatePrinter({
                waveMode: e.target.value as 'off' | 'fine' | 'wide'
              })
            }
            className="rounded border border-slate-300 bg-white px-2 py-0.5"
          >
            <option value="off">Off</option>
            <option value="fine">Fine Spray</option>
            <option value="wide">Wider Spray (Anti-Banding)</option>
          </select>
        </label>
      </section>

      {/* Maintenance & Local RIP Export */}
      <section className="space-y-2 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          Head Check & Direct Export
        </div>
        <button
          type="button"
          onClick={onPrintNozzleCheck}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-slate-300 bg-slate-50 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
        >
          <Wrench className="h-3.5 w-3.5 text-[#18579b]" />
          Print Nozzle Check Sheet
        </button>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'pdf', label: 'PDF' },
              { id: 'jpeg', label: 'JPEG' },
              { id: 'png', label: 'PNG' },
              { id: 'svg', label: 'SVG' },
              { id: 'psd', label: 'PSD' },
              { id: 'white-mask', label: 'White' }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onExportFormat(item.id)}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white py-1 text-[11px] font-semibold hover:bg-slate-50"
            >
              <Download className="h-3 w-3 text-[#18579b]" />
              {item.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
