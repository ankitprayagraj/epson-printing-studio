'use client';

import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: ReadonlyArray<{ keys: string; action: string }> = [
  { keys: 'Cmd / Ctrl + D', action: 'Smart Duplicate (Step-and-Repeat spacing)' },
  { keys: 'Cmd / Ctrl + G', action: 'Group selected layers' },
  { keys: 'Cmd / Ctrl + Shift + G', action: 'Ungroup selected group' },
  { keys: 'Cmd / Ctrl + Z', action: 'Undo last canvas action' },
  { keys: 'Cmd / Ctrl + Shift + Z', action: 'Redo canvas action' },
  { keys: 'Cmd / Ctrl + C / V', action: 'Copy & Paste selected layers / group' },
  { keys: 'Cmd / Ctrl + A', action: 'Select all visible layers' },
  { keys: 'Cmd / Ctrl + Shift + L', action: 'Lock / Unlock selected layer(s)' },
  { keys: 'Cmd / Ctrl + ] / [', action: 'Bring layer forward / Send backward' },
  { keys: 'Shift + Click', action: 'Multi-select layers on platen or tray' },
  { keys: 'Arrow Keys / Shift + Arrows', action: 'Nudge 0.5 mm / 5 mm' },
  { keys: 'Alt + Drag', action: 'Bypass magnetic alignment snap' },
  { keys: 'Cmd / Ctrl + = / - / 0', action: 'Zoom in / Zoom out / Fit' },
  { keys: 'Delete / Backspace', action: 'Remove selected layer(s)' }
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-300 bg-[#f4f6f9] text-xs text-slate-800 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-300 bg-[#e6ebf1] px-4 py-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Keyboard className="h-4 w-4 text-[#18579b]" />
            Canva-Style Studio Shortcuts
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] divide-y divide-slate-200 overflow-y-auto p-3">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <span className="text-slate-700">{item.action}</span>
              <kbd className="shrink-0 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
