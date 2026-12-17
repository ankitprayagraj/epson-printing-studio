'use client';

import { Eye } from 'lucide-react';
import type {
  ViewChannelMode,
  WhiteTabSettings,
  WhiteUnderbaseMode
} from '@/lib/rip/types';

interface WhiteTabProps {
  white: WhiteTabSettings;
  viewMode: ViewChannelMode;
  onUpdateWhite: (patch: Partial<WhiteTabSettings>) => void;
  onToggleViewWhite: () => void;
}

export function WhiteTab({
  white,
  viewMode,
  onUpdateWhite,
  onToggleViewWhite
}: WhiteTabProps) {
  const underbaseModes: Array<{
    id: WhiteUnderbaseMode;
    label: string;
    hint: string;
  }> = [
    {
      id: 'under-color',
      label: '100% White Under Any Colored Pixel',
      hint: 'Solid white underbase strictly behind opaque artwork pixels (standard DTF/DTG).'
    },
    {
      id: 'gradient',
      label: 'Gradient White Underbase',
      hint: 'Proportional white ink density based on pixel luminance & alpha for soft blends.'
    },
    {
      id: 'fill-all',
      label: 'Fill All Bounding Area',
      hint: 'Uniform solid white rectangle across the entire artwork bounds.'
    },
    {
      id: 'none',
      label: 'Disable White Underbase (CMYK Only)',
      hint: 'Skip white plate generation for light garments or white paper.'
    }
  ];

  return (
    <div className="space-y-4 text-xs text-slate-800">
      {/* View White Quick Toggle */}
      <section className="rounded border border-slate-300 bg-white p-2.5">
        <div className="mb-2 font-semibold text-[#18579b]">
          White Underbase Preview
        </div>
        <button
          type="button"
          onClick={onToggleViewWhite}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded border py-1.5 font-semibold transition-colors ${
            viewMode === 'white'
              ? 'border-[#18579b] bg-[#18579b] text-white'
              : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          {viewMode === 'white'
            ? 'Viewing White Layer (Click for Combined)'
            : 'View White Ink Mask'}
        </button>
        <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-700">
          <input
            type="checkbox"
            checked={white.highlightWhiteOverlay}
            onChange={(e) =>
              onUpdateWhite({ highlightWhiteOverlay: e.target.checked })
            }
          />
          Cyan Tint Highlight in View White Mode
        </label>
      </section>

      {/* Underbase Generation Mode */}
      <section className="space-y-2 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          White Ink Generation Mode
        </div>

        <div className="space-y-1.5">
          {underbaseModes.map((mode) => (
            <label
              key={mode.id}
              className={`block cursor-pointer rounded border p-2 ${
                white.underbaseMode === mode.id
                  ? 'border-[#18579b] bg-blue-50/70'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <input
                  type="radio"
                  name="underbaseMode"
                  checked={white.underbaseMode === mode.id}
                  onChange={() => onUpdateWhite({ underbaseMode: mode.id })}
                />
                <span>{mode.label}</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] leading-snug text-slate-600">
                {mode.hint}
              </p>
            </label>
          ))}
        </div>
      </section>

      {/* White Ink Density & Choke / Spread */}
      <section className="space-y-3 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          White Volume & Choke (Edge Trim)
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="font-medium text-slate-700">
              White Ink Density (%)
            </span>
            <span className="font-mono font-semibold">{white.whiteDensity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={white.whiteDensity}
            onChange={(e) =>
              onUpdateWhite({ whiteDensity: Number(e.target.value) })
            }
            className="w-full accent-[#18579b]"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="font-medium text-slate-700">
              Choke / Underbase Shrink (px)
            </span>
            <span className="font-mono font-semibold">{white.chokePx} px</span>
          </div>
          <input
            type="range"
            min={0}
            max={6}
            step={1}
            value={white.chokePx}
            onChange={(e) =>
              onUpdateWhite({ chokePx: Number(e.target.value) })
            }
            className="w-full accent-[#18579b]"
          />
          <p className="text-[11px] text-slate-500">
            Shrinks the white underbase inward to prevent white outlines peeking outside dark prints.
          </p>
        </label>
      </section>
    </div>
  );
}
