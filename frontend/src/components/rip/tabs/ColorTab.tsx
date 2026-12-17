'use client';

import { DEFAULT_COLOR_SETTINGS } from '@/lib/rip/paperSizes';
import type {
  ColorTabSettings,
  DitherMode,
  IccPresetCode
} from '@/lib/rip/types';

interface ColorTabProps {
  color: ColorTabSettings;
  onUpdateColor: (patch: Partial<ColorTabSettings>) => void;
}

export function ColorTab({ color, onUpdateColor }: ColorTabProps) {
  const cmykSliders: Array<{
    key: 'cyan' | 'magenta' | 'yellow' | 'black';
    label: string;
    accent: string;
  }> = [
    { key: 'cyan', label: 'Cyan (C)', accent: 'accent-cyan-600' },
    { key: 'magenta', label: 'Magenta (M)', accent: 'accent-pink-600' },
    { key: 'yellow', label: 'Yellow (Y)', accent: 'accent-amber-500' },
    { key: 'black', label: 'Black (K)', accent: 'accent-slate-900' }
  ];

  return (
    <div className="space-y-4 text-xs text-slate-800">
      {/* CMYK Channel Ink Limits */}
      <section className="space-y-2.5 rounded border border-slate-300 bg-white p-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#18579b]">
            CMYK Ink Volume Limits
          </span>
          <button
            type="button"
            onClick={() => onUpdateColor(DEFAULT_COLOR_SETTINGS)}
            className="text-[11px] font-medium text-[#18579b] hover:underline"
          >
            Reset
          </button>
        </div>

        {cmykSliders.map((item) => (
          <label key={item.key} className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="font-mono font-semibold">{color[item.key]}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={color[item.key]}
              onChange={(e) =>
                onUpdateColor({ [item.key]: Number(e.target.value) })
              }
              className={`w-full ${item.accent}`}
            />
          </label>
        ))}

        <label className="block space-y-1 border-t border-slate-200 pt-2">
          <div className="flex justify-between text-[11px]">
            <span className="font-semibold text-slate-700">
              Total Ink Limit / Density
            </span>
            <span className="font-mono font-semibold">{color.inkDensity}%</span>
          </div>
          <input
            type="range"
            min={20}
            max={100}
            value={color.inkDensity}
            onChange={(e) =>
              onUpdateColor({ inkDensity: Number(e.target.value) })
            }
            className="w-full accent-[#18579b]"
          />
        </label>
      </section>

      {/* ICC Color Profile & Dithering */}
      <section className="space-y-2.5 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          ICC Profile & Halftone Screening
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Color Profile Preset
          </span>
          <select
            value={color.iccPreset}
            onChange={(e) =>
              onUpdateColor({ iccPreset: e.target.value as IccPresetCode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="srgb">Standard sRGB Neutral</option>
            <option value="dtf-vibrant">DTF PET Film Vibrant</option>
            <option value="dtg-cotton">DTG Pretreated Cotton</option>
            <option value="uv-gloss">UV Flatbed Gloss High-Contrast</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            ICC Profile Tag
          </span>
          <input
            type="text"
            value={color.customIccName}
            onChange={(e) => onUpdateColor({ customIccName: e.target.value })}
            className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-[11px]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Halftone / Dithering Mode
          </span>
          <select
            value={color.ditherMode}
            onChange={(e) =>
              onUpdateColor({ ditherMode: e.target.value as DitherMode })
            }
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="contone">Smooth Contone (Default)</option>
            <option value="floyd-steinberg">
              Stochastic FM Dither (Floyd-Steinberg)
            </option>
            <option value="am-halftone">AM Ordered Dot Screening</option>
          </select>
        </label>
      </section>

      {/* Tone Curves */}
      <section className="space-y-2.5 rounded border border-slate-300 bg-white p-2.5">
        <div className="font-semibold text-[#18579b]">
          Color Tone & Gamma Adjustments
        </div>

        {(
          [
            { key: 'brightness', label: 'Brightness', min: -50, max: 50, step: 1 },
            { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1 },
            { key: 'saturation', label: 'Saturation', min: -50, max: 50, step: 1 },
            { key: 'gamma', label: 'Gamma', min: 0.5, max: 2.2, step: 0.05 }
          ] as const
        ).map((ctrl) => (
          <label key={ctrl.key} className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="font-medium text-slate-700">{ctrl.label}</span>
              <span className="font-mono font-semibold">
                {ctrl.key === 'gamma'
                  ? color.gamma.toFixed(2)
                  : `${color[ctrl.key] > 0 ? '+' : ''}${color[ctrl.key]}`}
              </span>
            </div>
            <input
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={color[ctrl.key]}
              onChange={(e) =>
                onUpdateColor({ [ctrl.key]: Number(e.target.value) })
              }
              className="w-full accent-[#18579b]"
            />
          </label>
        ))}
      </section>
    </div>
  );
}
