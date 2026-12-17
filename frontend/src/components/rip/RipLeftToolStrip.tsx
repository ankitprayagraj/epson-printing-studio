'use client';

import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  FlipHorizontal,
  FlipVertical,
  FolderPlus,
  Grid2x2,
  Group,
  Lock,
  Maximize2,
  RotateCw,
  Trash2,
  Ungroup,
  Unlock
} from 'lucide-react';

interface RipLeftToolStripProps {
  hasSelection: boolean;
  canGroup: boolean;
  canUngroup: boolean;
  isLocked: boolean;
  isMirroredX: boolean;
  onAddArtwork: () => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleLock: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onToggleMirrorX: () => void;
  onToggleMirrorY: () => void;
  onRotate90: () => void;
  onCenterH: () => void;
  onCenterV: () => void;
  onFitToMargins: () => void;
  onAutoTile: () => void;
  onDelete: () => void;
}

export function RipLeftToolStrip({
  hasSelection,
  canGroup,
  canUngroup,
  isLocked,
  isMirroredX,
  onAddArtwork,
  onDuplicate,
  onGroup,
  onUngroup,
  onToggleLock,
  onBringForward,
  onSendBackward,
  onToggleMirrorX,
  onToggleMirrorY,
  onRotate90,
  onCenterH,
  onCenterV,
  onFitToMargins,
  onAutoTile,
  onDelete
}: RipLeftToolStripProps) {
  const buttons = [
    {
      label: 'Open Artwork',
      icon: FolderPlus,
      onClick: onAddArtwork,
      disabled: false,
      active: false
    },
    {
      label: 'Smart Duplicate (Cmd/Ctrl+D)',
      icon: Copy,
      onClick: onDuplicate,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Group Selected Layers (Cmd/Ctrl+G)',
      icon: Group,
      onClick: onGroup,
      disabled: !canGroup,
      active: false
    },
    {
      label: 'Ungroup Layers (Cmd/Ctrl+Shift+G)',
      icon: Ungroup,
      onClick: onUngroup,
      disabled: !canUngroup,
      active: false
    },
    {
      label: isLocked ? 'Unlock Layer (Cmd/Ctrl+Shift+L)' : 'Lock Layer (Cmd/Ctrl+Shift+L)',
      icon: isLocked ? Lock : Unlock,
      onClick: onToggleLock,
      disabled: !hasSelection,
      active: isLocked
    },
    {
      label: 'Bring Forward (Cmd/Ctrl+])',
      icon: ArrowUp,
      onClick: onBringForward,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Send Backward (Cmd/Ctrl+[)',
      icon: ArrowDown,
      onClick: onSendBackward,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Mirror Horizontal (DTF)',
      icon: FlipHorizontal,
      onClick: onToggleMirrorX,
      disabled: !hasSelection,
      active: isMirroredX
    },
    {
      label: 'Flip Vertical',
      icon: FlipVertical,
      onClick: onToggleMirrorY,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Rotate 90° Clockwise',
      icon: RotateCw,
      onClick: onRotate90,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Center Horizontally',
      icon: AlignCenterHorizontal,
      onClick: onCenterH,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Center Vertically',
      icon: AlignCenterVertical,
      onClick: onCenterV,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Fit Inside Print Margins',
      icon: Maximize2,
      onClick: onFitToMargins,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Auto-Tile / Nest Pattern',
      icon: Grid2x2,
      onClick: onAutoTile,
      disabled: !hasSelection,
      active: false
    },
    {
      label: 'Delete Selected Artwork',
      icon: Trash2,
      onClick: onDelete,
      disabled: !hasSelection,
      active: false,
      danger: true
    }
  ];

  return (
    <aside className="flex w-11 shrink-0 flex-col items-center gap-1.5 border-r border-[#b9c4d4] bg-[#e6ebf1] py-2">
      {buttons.map((btn) => {
        const Icon = btn.icon;
        return (
          <button
            key={btn.label}
            type="button"
            title={btn.label}
            disabled={btn.disabled}
            onClick={btn.onClick}
            className={`flex h-8 w-8 items-center justify-center rounded border transition-colors ${
              btn.active
                ? 'border-[#18579b] bg-[#18579b] text-white'
                : btn.danger
                  ? 'border-transparent text-rose-700 hover:border-rose-300 hover:bg-rose-50 disabled:text-slate-400'
                  : 'border-transparent text-slate-700 hover:border-slate-300 hover:bg-white disabled:text-slate-400'
            } disabled:cursor-not-allowed disabled:hover:border-transparent disabled:hover:bg-transparent`}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </aside>
  );
}
