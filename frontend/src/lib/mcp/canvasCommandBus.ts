import type {
  ColorTabSettings,
  ExportFormat,
  PrinterTabSettings,
  SubstrateMode,
  ViewChannelMode,
  WhiteTabSettings
} from '@/lib/rip/types';

export type RipCanvasCommand =
  | { type: 'load_sample_artwork'; payload: Record<string, never> }
  | { type: 'load_image_url'; payload: { url: string; name?: string } }
  | {
      type: 'update_artwork_transform';
      payload: {
        xMm?: number;
        yMm?: number;
        widthMm?: number;
        heightMm?: number;
        rotationDeg?: 0 | 90 | 180 | 270;
        mirrorX?: boolean;
        mirrorY?: boolean;
        visible?: boolean;
      };
    }
  | { type: 'update_color_settings'; payload: Partial<ColorTabSettings> }
  | { type: 'update_white_settings'; payload: Partial<WhiteTabSettings> }
  | { type: 'update_printer_settings'; payload: Partial<PrinterTabSettings> }
  | { type: 'set_view_mode'; payload: { viewMode: ViewChannelMode } }
  | { type: 'set_substrate'; payload: { substrate: SubstrateMode } }
  | {
      type: 'auto_tile_artwork';
      payload: {
        rows?: number;
        cols?: number;
        gapXMm?: number;
        gapYMm?: number;
      };
    }
  | { type: 'smart_duplicate'; payload: Record<string, never> }
  | { type: 'group_layers'; payload: Record<string, never> }
  | { type: 'ungroup_layers'; payload: Record<string, never> }
  | { type: 'select_all_layers'; payload: Record<string, never> }
  | { type: 'toggle_lock_layer'; payload: Record<string, never> }
  | {
      type: 'reorder_layer';
      payload: { direction: 'front' | 'back' | 'forward' | 'backward' };
    }
  | { type: 'undo_canvas'; payload: Record<string, never> }
  | { type: 'redo_canvas'; payload: Record<string, never> }
  | {
      type: 'export_rip_sheet';
      payload: { format: ExportFormat | 'white-mask' };
    }
  | { type: 'save_work_template'; payload: { name: string } }
  | { type: 'load_work_template'; payload: { nameOrId: string } }
  | { type: 'duplicate_work_template'; payload: { nameOrId: string } }
  | {
      type: 'rename_work_template';
      payload: { nameOrId: string; newName: string };
    }
  | {
      type: 'apply_photo_layout';
      payload: {
        layoutId: string;
        marginMm?: number;
        gapMm?: number;
        createEmptyPlacers?: boolean;
        lockPlacers?: boolean;
      };
    }
  | {
      type: 'set_placer_crop';
      payload: {
        scale?: number;
        offsetX?: number;
        offsetY?: number;
        reset?: boolean;
      };
    }
  | { type: 'trigger_rip_print'; payload: Record<string, never> };

export interface RipCanvasEnvelope {
  id: string;
  timestamp: string;
  command: RipCanvasCommand;
}

type CommandListener = (envelope: RipCanvasEnvelope) => void;

class CanvasCommandBus {
  private listeners = new Set<CommandListener>();

  subscribe(listener: CommandListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  publish(command: RipCanvasCommand): {
    deliveredToClients: number;
    envelope: RipCanvasEnvelope;
  } {
    const envelope: RipCanvasEnvelope = {
      id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      command
    };

    for (const listener of this.listeners) {
      listener(envelope);
    }

    return {
      deliveredToClients: this.listeners.size,
      envelope
    };
  }

  getClientCount(): number {
    return this.listeners.size;
  }
}

const globalForBus = globalThis as unknown as {
  __ripCanvasCommandBus?: CanvasCommandBus;
};

export const canvasCommandBus =
  globalForBus.__ripCanvasCommandBus ??
  (globalForBus.__ripCanvasCommandBus = new CanvasCommandBus());
