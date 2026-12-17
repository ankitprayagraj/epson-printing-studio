'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { epsonApiClient } from '@/lib/api/epsonApiClient';
import type { RipCanvasEnvelope } from '@/lib/mcp/canvasCommandBus';
import {
  exportMediaSheetToSvg,
  loadImageElement,
  renderMediaSheetForPrint,
  renderNozzleCheckSheet
} from '@/lib/rip/canvasCompositor';
import {
  exportMediaSheetToPsd,
  importPsdFile
} from '@/lib/rip/psdCodec';
import {
  buildEpsonPrintSettings,
  computeTiledArtworks,
  DEFAULT_COLOR_SETTINGS,
  DEFAULT_LAYOUT_SETTINGS,
  DEFAULT_PRINTER_SETTINGS,
  DEFAULT_WHITE_SETTINGS,
  getEffectiveMediaDimensionsMm,
  pxToMm
} from '@/lib/rip/paperSizes';
import {
  computeNextStepRepeatPosition,
  createStepRepeatChain,
  expandSelectionWithGroups,
  reorderArtworksLayer,
  type StepRepeatChain
} from '@/lib/rip/smartLayout';
import type {
  ArtworkItem,
  ColorTabSettings,
  EpsonAuthStatus,
  EpsonCapabilitiesResponse,
  EpsonDeviceInfo,
  EpsonWebhookEvent,
  ExportFormat,
  LayoutSettings,
  PrintQueueJob,
  PrinterTabSettings,
  RipWorkspacePreset,
  SubstrateMode,
  UnitSystem,
  ViewChannelMode,
  WhiteTabSettings
} from '@/lib/rip/types';
import {
  computePhotoLayoutBoxes,
  PHOTO_LAYOUT_PRESETS,
  type PhotoLayoutPreset
} from '@/lib/rip/photoLayouts';
import {
  createWorkTemplate,
  deleteWorkTemplate,
  duplicateWorkTemplate,
  findWorkTemplate,
  loadWorkTemplatesFromStorage,
  renameWorkTemplate,
  saveWorkTemplatesToStorage,
  type WorkTemplate
} from '@/lib/rip/workTemplates';
import {
  addBrandColorSwatch,
  addBrandFontPreset,
  addBrandImageAsset,
  createBrandKit,
  deleteBrandKit,
  duplicateBrandKit,
  loadBrandKitsFromStorage,
  removeBrandColorSwatch,
  removeBrandFontPreset,
  removeBrandImageAsset,
  renameBrandKit,
  renderBrandColorSwatchDataUrl,
  renderBrandFontStampDataUrl,
  saveBrandKitsToStorage,
  updateBrandGuidelines,
  type BrandImageCategory,
  type BrandKit
} from '@/lib/rip/brandKit';
import { BrandKitModal } from './BrandKitModal';
import { EpsonConnectModal } from './EpsonConnectModal';
import { PhotoLayoutModal } from './PhotoLayoutModal';
import { RipBottomDock } from './RipBottomDock';
import { RipInspectorPanel, type InspectorTabId } from './RipInspectorPanel';
import { RipLeftToolStrip } from './RipLeftToolStrip';
import { RipMediaCanvas } from './RipMediaCanvas';
import { RipTopToolbar } from './RipTopToolbar';
import { ShortcutsModal } from './ShortcutsModal';
import { TemplatesModal } from './TemplatesModal';
import { ColorTab } from './tabs/ColorTab';
import { LayoutTab } from './tabs/LayoutTab';
import { PrinterTab } from './tabs/PrinterTab';
import { WhiteTab } from './tabs/WhiteTab';

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `art-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createSampleSvgDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="720" viewBox="0 0 900 720">
    <defs>
      <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#00c6ff"/>
        <stop offset="50%" stop-color="#ff2a85"/>
        <stop offset="100%" stop-color="#ffb800"/>
      </linearGradient>
    </defs>
    <circle cx="450" cy="340" r="260" fill="url(#g1)"/>
    <circle cx="450" cy="340" r="215" fill="#101828"/>
    <path d="M260 365 L370 210 L450 325 L540 190 L640 365 Z" fill="#38bdf8"/>
    <text x="450" y="455" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="68" fill="#ffffff">ACRORIP DTF</text>
    <text x="450" y="510" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="28" fill="#facc15">EPSON CONNECT V2 READY</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function RipWorkbench() {
  const [unit, setUnit] = useState<UnitSystem>('mm');
  const [viewMode, setViewMode] = useState<ViewChannelMode>('combined');
  const [substrate, setSubstrate] = useState<SubstrateMode>('dtf-film');
  const [zoom, setZoom] = useState<number>(0.85);
  const [activeTab, setActiveTab] = useState<InspectorTabId>('layout');

  const [layout, setLayout] = useState<LayoutSettings>(DEFAULT_LAYOUT_SETTINGS);
  const [printer, setPrinter] = useState<PrinterTabSettings>(
    DEFAULT_PRINTER_SETTINGS
  );
  const [color, setColor] = useState<ColorTabSettings>(DEFAULT_COLOR_SETTINGS);
  const [white, setWhite] = useState<WhiteTabSettings>(DEFAULT_WHITE_SETTINGS);

  const [artworks, setArtworks] = useState<ArtworkItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<ArtworkItem[][]>([]);
  const [redoStack, setRedoStack] = useState<ArtworkItem[][]>([]);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isPhotoLayoutOpen, setIsPhotoLayoutOpen] = useState(false);
  const [isBrandKitOpen, setIsBrandKitOpen] = useState(false);
  const [brandKits, setBrandKits] = useState<BrandKit[]>([]);
  const [activeBrandKitId, setActiveBrandKitId] = useState<string>('');
  const [workTemplates, setWorkTemplates] = useState<WorkTemplate[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const clipboardRef = useRef<ArtworkItem[]>([]);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [, setImageCacheTick] = useState(0);

  const [authStatus, setAuthStatus] = useState<EpsonAuthStatus | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<EpsonDeviceInfo | null>(null);
  const [capabilities, setCapabilities] =
    useState<EpsonCapabilitiesResponse | null>(null);
  const [isSyncingCapabilities, setIsSyncingCapabilities] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  const [jobs, setJobs] = useState<PrintQueueJob[]>([]);
  const [webhookEvents, setWebhookEvents] = useState<EpsonWebhookEvent[]>([]);
  const [logs, setLogs] = useState<string[]>([
    'Web RIP Studio initialized. Connected to common Epson Connect V2 API (/api/epson).'
  ]);
  const [isPrinting, setIsPrinting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const placeholderFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPlaceholderIdRef = useRef<string | null>(null);
  const presetInputRef = useRef<HTMLInputElement | null>(null);
  const stepRepeatChainRef = useRef<StepRepeatChain | null>(null);

  const appendLog = useCallback((entry: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${time}] ${entry}`, ...prev].slice(0, 60));
  }, []);

  const commitArtworks = useCallback(
    (updater: (prev: ArtworkItem[]) => ArtworkItem[]) => {
      setArtworks((prev) => {
        setUndoStack((hist) => [...hist.slice(-39), prev]);
        setRedoStack([]);
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((hist) => hist.slice(0, -1));
    setRedoStack((hist) => [...hist, artworks]);
    setArtworks(previous);
    appendLog('Undid last canvas change.');
  }, [undoStack, artworks, appendLog]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((hist) => hist.slice(0, -1));
    setUndoStack((hist) => [...hist, artworks]);
    setArtworks(next);
    appendLog('Redid canvas change.');
  }, [redoStack, artworks, appendLog]);

  const refreshBackendState = useCallback(async () => {
    try {
      const status = await epsonApiClient.getAuthStatus();
      setAuthStatus(status);
      if (status.deviceAuth.authenticated) {
        const info = await epsonApiClient.getDeviceInfo();
        setDeviceInfo(info);
      } else {
        setDeviceInfo(null);
      }
    } catch (err) {
      appendLog(`Backend status check: ${(err as Error).message}`);
    }
  }, [appendLog]);

  useEffect(() => {
    setWorkTemplates(loadWorkTemplatesFromStorage());
    refreshBackendState();
    const onWindowMessage = (event: MessageEvent) => {
      if (event.data?.type === 'epson-auth-complete') {
        refreshBackendState();
        appendLog(
          event.data.success
            ? 'Epson OAuth callback completed successfully.'
            : `Epson OAuth callback failed: ${event.data.error || 'unknown'}`
        );
      }
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [refreshBackendState, appendLog]);

  useEffect(() => {
    const loadedKits = loadBrandKitsFromStorage();
    setBrandKits(loadedKits);
    setActiveBrandKitId(loadedKits[0]?.id ?? '');
  }, []);

  const persistBrandKits = useCallback((next: BrandKit[]) => {
    setBrandKits(next);
    saveBrandKitsToStorage(next);
  }, []);

  const { widthMm: mediaWidthMm, heightMm: mediaHeightMm } =
    getEffectiveMediaDimensionsMm(printer, layout);

  const selectedArtwork =
    artworks.find((item) => item.id === selectedId) ?? null;

  const addImageDataUrl = useCallback(
    async (src: string, name: string) => {
      const imgEl = await loadImageElement(src);
      const id = makeId();
      imageCacheRef.current.set(id, imgEl);
      setImageCacheTick((n) => n + 1);

      const defaultWidthMm = Math.min(
        mediaWidthMm - layout.marginLeftMm - layout.marginRightMm,
        Math.max(45, Number(pxToMm(imgEl.naturalWidth, 300).toFixed(1)))
      );
      const aspect =
        imgEl.naturalHeight / Math.max(1, imgEl.naturalWidth);
      const defaultHeightMm = Number((defaultWidthMm * aspect).toFixed(1));

      const nextArtwork: ArtworkItem = {
        id,
        name,
        src,
        naturalWidth: imgEl.naturalWidth || 900,
        naturalHeight: imgEl.naturalHeight || 720,
        xMm: layout.marginLeftMm + 10,
        yMm: layout.marginTopMm + 10,
        widthMm: defaultWidthMm,
        heightMm: defaultHeightMm,
        rotationDeg: 0,
        mirrorX: true,
        mirrorY: false,
        lockAspect: true,
        visible: true
      };

      setArtworks((prev) => {
        setUndoStack((hist) => [...hist.slice(-39), prev]);
        setRedoStack([]);
        return [...prev, nextArtwork];
      });
      setSelectedId(id);
      setSelectedIds([id]);
      appendLog(`Loaded artwork "${name}" (${nextArtwork.widthMm}×${nextArtwork.heightMm} mm).`);
    },
    [
      appendLog,
      layout.marginLeftMm,
      layout.marginRightMm,
      layout.marginTopMm,
      mediaWidthMm
    ]
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList) => {
      for (const file of Array.from(fileList)) {
        if (file.name.toLowerCase().endsWith('.psd')) {
          try {
            const buffer = await file.arrayBuffer();
            const psdLayers = await importPsdFile(buffer, { defaultDpi: 300 });
            const created: ArtworkItem[] = [];

            for (const layer of psdLayers) {
              const imgEl = await loadImageElement(layer.dataUrl);
              const id = makeId();
              imageCacheRef.current.set(id, imgEl);
              created.push({
                id,
                name: layer.name,
                src: layer.dataUrl,
                naturalWidth: layer.naturalWidth,
                naturalHeight: layer.naturalHeight,
                xMm: layer.xMm,
                yMm: layer.yMm,
                widthMm: layer.widthMm,
                heightMm: layer.heightMm,
                rotationDeg: 0,
                mirrorX: false,
                mirrorY: false,
                lockAspect: true,
                visible: layer.visible,
                groupId: layer.groupId
              });
            }

            if (created.length > 0) {
              setImageCacheTick((n) => n + 1);
              commitArtworks((prev) => [...prev, ...created]);
              setSelectedId(created[0].id);
              setSelectedIds(created.map((c) => c.id));
              appendLog(
                `Imported PSD "${file.name}" (${created.length} layer(s)).`
              );
            }
          } catch (err) {
            appendLog(`PSD import failed: ${(err as Error).message}`);
          }
          continue;
        }

        const reader = new FileReader();
        await new Promise<void>((resolve) => {
          reader.onload = async () => {
            if (typeof reader.result === 'string') {
              await addImageDataUrl(reader.result, file.name);
            }
            resolve();
          };
          reader.readAsDataURL(file);
        });
      }
    },
    [addImageDataUrl, commitArtworks, appendLog]
  );

  const handleLoadSample = useCallback(async () => {
    await addImageDataUrl(createSampleSvgDataUrl(), 'sample-dtf-crest.svg');
  }, [addImageDataUrl]);

  const updateSelectedArtwork = useCallback(
    (patch: Partial<ArtworkItem>) => {
      if (!selectedId) return;
      if (
        (patch.xMm !== undefined || patch.yMm !== undefined) &&
        stepRepeatChainRef.current?.cloneId === selectedId
      ) {
        stepRepeatChainRef.current = {
          ...stepRepeatChainRef.current,
          lockedDeltaXMm: null,
          lockedDeltaYMm: null
        };
      }
      setArtworks((prev) =>
        prev.map((item) => (item.id === selectedId ? { ...item, ...patch } : item))
      );
    },
    [selectedId]
  );

  const updateArtworkById = useCallback(
    (id: string, patch: Partial<ArtworkItem>) => {
      if (
        (patch.xMm !== undefined || patch.yMm !== undefined) &&
        stepRepeatChainRef.current?.cloneId === id
      ) {
        stepRepeatChainRef.current = {
          ...stepRepeatChainRef.current,
          lockedDeltaXMm: null,
          lockedDeltaYMm: null
        };
      }
      setArtworks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleMoveArtworks = useCallback(
    (updates: Array<{ id: string; xMm: number; yMm: number }>) => {
      const map = new Map(updates.map((u) => [u.id, u]));
      if (
        stepRepeatChainRef.current &&
        map.has(stepRepeatChainRef.current.cloneId)
      ) {
        stepRepeatChainRef.current = {
          ...stepRepeatChainRef.current,
          lockedDeltaXMm: null,
          lockedDeltaYMm: null
        };
      }
      setArtworks((prev) =>
        prev.map((item) => {
          const patch = map.get(item.id);
          return patch ? { ...item, xMm: patch.xMm, yMm: patch.yMm } : item;
        })
      );
    },
    []
  );

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedArtwork) return;
    const activeIds = selectedIds.length > 0 ? selectedIds : [selectedArtwork.id];
    const itemsToClone = artworks.filter((a) => activeIds.includes(a.id));
    if (itemsToClone.length === 0) return;

    const activeChain = stepRepeatChainRef.current;
    const isContinuingChain = activeChain?.cloneId === selectedArtwork.id;

    let deltaXMm = 8;
    let deltaYMm = 8;
    let lockedDelta: { deltaXMm: number; deltaYMm: number } | null = null;

    if (isContinuingChain && activeChain) {
      const next = computeNextStepRepeatPosition(selectedArtwork, activeChain);
      deltaXMm = next.deltaXMm;
      deltaYMm = next.deltaYMm;
      lockedDelta = { deltaXMm, deltaYMm };
    }

    const groupMap = new Map<string, string>();
    const clonedItems: ArtworkItem[] = [];
    let primaryClone: ArtworkItem | null = null;

    for (const item of itemsToClone) {
      const cloneId = makeId();
      const cachedImg = imageCacheRef.current.get(item.id);
      if (cachedImg) {
        imageCacheRef.current.set(cloneId, cachedImg);
      }

      let nextGroupId = item.groupId;
      if (item.groupId) {
        if (!groupMap.has(item.groupId)) {
          groupMap.set(item.groupId, `grp-${makeId().slice(0, 8)}`);
        }
        nextGroupId = groupMap.get(item.groupId);
      }

      const cloned: ArtworkItem = {
        ...item,
        id: cloneId,
        groupId: nextGroupId,
        locked: false,
        name: `${item.name.replace(/ \(Copy(?: \d+)?\)$/, '')} (Copy)`,
        xMm: Number((item.xMm + deltaXMm).toFixed(2)),
        yMm: Number((item.yMm + deltaYMm).toFixed(2))
      };

      clonedItems.push(cloned);
      if (item.id === selectedArtwork.id) {
        primaryClone = cloned;
      }
    }

    const leadClone = primaryClone ?? clonedItems[0];
    stepRepeatChainRef.current = createStepRepeatChain(
      selectedArtwork,
      leadClone,
      lockedDelta
    );

    commitArtworks((prev) => [...prev, ...clonedItems]);
    setSelectedId(leadClone.id);
    setSelectedIds(clonedItems.map((c) => c.id));

    if (lockedDelta) {
      appendLog(
        `Smart Duplicate ${clonedItems.length} item(s) (ΔX ${lockedDelta.deltaXMm >= 0 ? '+' : ''}${lockedDelta.deltaXMm} mm, ΔY ${lockedDelta.deltaYMm >= 0 ? '+' : ''}${lockedDelta.deltaYMm} mm).`
      );
    } else {
      appendLog(
        `Duplicated ${clonedItems.length} item(s). Align & press ⌘D again to repeat spacing.`
      );
    }
  }, [selectedArtwork, selectedIds, artworks, commitArtworks, appendLog]);

  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const newGroupId = `grp-${makeId().slice(0, 8)}`;
    const selectedSet = new Set(selectedIds);
    commitArtworks((prev) =>
      prev.map((item) =>
        selectedSet.has(item.id) ? { ...item, groupId: newGroupId } : item
      )
    );
    appendLog(`Grouped ${selectedIds.length} layers (${newGroupId}).`);
  }, [selectedIds, commitArtworks, appendLog]);

  const handleUngroupSelected = useCallback(() => {
    const selectedSet = new Set(selectedIds);
    const groupIds = new Set(
      artworks
        .filter((a) => selectedSet.has(a.id) && a.groupId)
        .map((a) => a.groupId as string)
    );
    if (groupIds.size === 0) return;

    commitArtworks((prev) =>
      prev.map((item) =>
        item.groupId && groupIds.has(item.groupId)
          ? { ...item, groupId: undefined }
          : item
      )
    );
    appendLog('Ungrouped selected layer group.');
  }, [selectedIds, artworks, commitArtworks, appendLog]);

  const handleToggleLockSelected = useCallback(
    (targetId?: string) => {
      const ids = targetId ? [targetId] : selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const anyUnlocked = artworks.some((a) => idSet.has(a.id) && !a.locked);
      commitArtworks((prev) =>
        prev.map((a) => (idSet.has(a.id) ? { ...a, locked: anyUnlocked } : a))
      );
      appendLog(anyUnlocked ? 'Locked layer(s).' : 'Unlocked layer(s).');
    },
    [selectedIds, artworks, commitArtworks, appendLog]
  );

  const handleCopyClipboard = useCallback(() => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    clipboardRef.current = artworks
      .filter((a) => idSet.has(a.id))
      .map((a) => ({ ...a }));
    appendLog(`Copied ${clipboardRef.current.length} layer(s) to clipboard.`);
  }, [selectedIds, artworks, appendLog]);

  const handlePasteClipboard = useCallback(() => {
    if (clipboardRef.current.length === 0) return;
    const groupMap = new Map<string, string>();
    const pasted: ArtworkItem[] = clipboardRef.current.map((item) => {
      const nextId = makeId();
      const cached = imageCacheRef.current.get(item.id);
      if (cached) imageCacheRef.current.set(nextId, cached);

      let nextGroupId = item.groupId;
      if (item.groupId) {
        if (!groupMap.has(item.groupId)) {
          groupMap.set(item.groupId, `grp-${makeId().slice(0, 8)}`);
        }
        nextGroupId = groupMap.get(item.groupId);
      }

      return {
        ...item,
        id: nextId,
        groupId: nextGroupId,
        locked: false,
        xMm: Number((item.xMm + 8).toFixed(2)),
        yMm: Number((item.yMm + 8).toFixed(2))
      };
    });

    clipboardRef.current = pasted.map((p) => ({ ...p }));
    commitArtworks((prev) => [...prev, ...pasted]);
    setSelectedId(pasted[0].id);
    setSelectedIds(pasted.map((p) => p.id));
    appendLog(`Pasted ${pasted.length} layer(s).`);
  }, [commitArtworks, appendLog]);

  const handleMoveLayer = useCallback(
    (direction: 'front' | 'back' | 'forward' | 'backward', targetId?: string) => {
      const ids = targetId ? [targetId] : selectedIds;
      if (ids.length === 0) return;
      commitArtworks((prev) => reorderArtworksLayer(prev, ids, direction));
    },
    [selectedIds, commitArtworks]
  );

  const handleAutoTile = useCallback(() => {
    if (!selectedArtwork) return;
    const cachedImg = imageCacheRef.current.get(selectedArtwork.id);
    const tiled = computeTiledArtworks(
      selectedArtwork,
      layout,
      mediaWidthMm,
      mediaHeightMm,
      makeId
    );

    for (const copy of tiled) {
      if (cachedImg) {
        imageCacheRef.current.set(copy.id, cachedImg);
      }
    }

    setArtworks((prev) => [...prev, ...tiled]);
    appendLog(`Nested ${tiled.length} tiled copies onto ${printer.paperSize}.`);
  }, [
    selectedArtwork,
    layout,
    mediaWidthMm,
    mediaHeightMm,
    printer.paperSize,
    appendLog
  ]);

  const handleDeleteArtwork = useCallback(
    (targetId?: string) => {
      const idsToDelete = targetId
        ? [targetId]
        : selectedIds.length > 0
          ? selectedIds
          : selectedId
            ? [selectedId]
            : [];
      if (idsToDelete.length === 0) return;

      const deleteSet = new Set(idsToDelete);
      for (const id of idsToDelete) {
        imageCacheRef.current.delete(id);
      }

      if (
        stepRepeatChainRef.current &&
        (deleteSet.has(stepRepeatChainRef.current.cloneId) ||
          deleteSet.has(stepRepeatChainRef.current.anchorId))
      ) {
        stepRepeatChainRef.current = null;
      }

      commitArtworks((prev) => prev.filter((item) => !deleteSet.has(item.id)));
      setSelectedIds((prev) => prev.filter((id) => !deleteSet.has(id)));
      if (selectedId && deleteSet.has(selectedId)) {
        setSelectedId(null);
      }
    },
    [selectedId, selectedIds, commitArtworks]
  );

  const handleSelectArtwork = useCallback(
    (id: string | null, additive = false) => {
      if (!id) {
        stepRepeatChainRef.current = null;
        setSelectedId(null);
        setSelectedIds([]);
        return;
      }

      if (id !== stepRepeatChainRef.current?.cloneId) {
        stepRepeatChainRef.current = null;
      }

      if (additive) {
        setSelectedIds((prev) => {
          const exists = prev.includes(id);
          const nextBase = exists
            ? prev.filter((item) => item !== id)
            : [...prev, id];
          return expandSelectionWithGroups(nextBase, artworks);
        });
        setSelectedId(id);
        return;
      }

      const expanded = expandSelectionWithGroups([id], artworks);
      setSelectedId(id);
      setSelectedIds(expanded);
    },
    [artworks]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (event.key === '?' || (mod && key === '/')) {
        event.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (mod && key === 'y') {
        event.preventDefault();
        handleRedo();
        return;
      }

      if (mod && key === 'a') {
        event.preventDefault();
        const visibleIds = artworks.filter((a) => a.visible).map((a) => a.id);
        setSelectedIds(visibleIds);
        setSelectedId(visibleIds[0] ?? null);
        return;
      }

      if (mod && key === 'c') {
        if (selectedIds.length > 0) {
          event.preventDefault();
          handleCopyClipboard();
        }
        return;
      }

      if (mod && key === 'v') {
        if (clipboardRef.current.length > 0) {
          event.preventDefault();
          handlePasteClipboard();
        }
        return;
      }

      if (mod && key === 'g') {
        event.preventDefault();
        if (event.shiftKey) {
          handleUngroupSelected();
        } else {
          handleGroupSelected();
        }
        return;
      }

      if (mod && event.shiftKey && key === 'l') {
        event.preventDefault();
        handleToggleLockSelected();
        return;
      }

      if (mod && (event.key === ']' || event.key === '[')) {
        event.preventDefault();
        const dir =
          event.key === ']'
            ? event.shiftKey
              ? 'front'
              : 'forward'
            : event.shiftKey
              ? 'back'
              : 'backward';
        handleMoveLayer(dir);
        return;
      }

      if (mod && (event.key === '=' || event.key === '+' || event.key === '-')) {
        event.preventDefault();
        const delta = event.key === '-' ? -0.15 : 0.15;
        setZoom((z) =>
          Math.max(0.25, Math.min(2.5, Number((z + delta).toFixed(2))))
        );
        return;
      }

      if (mod && event.key === '0') {
        event.preventDefault();
        setZoom(0.75);
        return;
      }

      if (mod && key === 'd') {
        if (selectedArtwork) {
          event.preventDefault();
          handleDuplicateSelected();
        }
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedIds.length > 0 || selectedArtwork) {
          event.preventDefault();
          handleDeleteArtwork();
        }
      } else if (
        selectedIds.length > 0 &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
      ) {
        event.preventDefault();
        const step = event.shiftKey ? 5 : 0.5;
        const dx =
          event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
        const dy =
          event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
        const idSet = new Set(selectedIds);
        const updates = artworks
          .filter((a) => idSet.has(a.id) && !a.locked)
          .map((a) => ({
            id: a.id,
            xMm: Number((a.xMm + dx).toFixed(2)),
            yMm: Number((a.yMm + dy).toFixed(2))
          }));
        handleMoveArtworks(updates);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    artworks,
    selectedArtwork,
    selectedIds,
    handleUndo,
    handleRedo,
    handleCopyClipboard,
    handlePasteClipboard,
    handleGroupSelected,
    handleUngroupSelected,
    handleToggleLockSelected,
    handleMoveLayer,
    handleDuplicateSelected,
    handleDeleteArtwork,
    handleMoveArtworks
  ]);

  const handleSyncCapabilities = async () => {
    setIsSyncingCapabilities(true);
    try {
      const caps = (await epsonApiClient.getCapabilities(
        printer.printMode
      )) as EpsonCapabilitiesResponse;
      setCapabilities(caps);
      const info = await epsonApiClient.getDeviceInfo();
      setDeviceInfo(info);
      appendLog(
        `Synced capabilities for ${info.productName}: ${caps.paperSizes?.length ?? 0} paper sizes.`
      );
    } catch (err) {
      appendLog(`Capability sync failed: ${(err as Error).message}`);
      setIsConnectModalOpen(true);
    } finally {
      setIsSyncingCapabilities(false);
    }
  };

  const handleApplyDeviceDefaults = async () => {
    try {
      const result = (await epsonApiClient.getCapabilities('default')) as {
        printSettings?: Partial<PrinterTabSettings>;
      };
      if (result.printSettings) {
        setPrinter((prev) => ({ ...prev, ...result.printSettings }));
        appendLog('Loaded printer default printSettings from Epson Connect.');
      }
    } catch (err) {
      appendLog(`Load defaults failed: ${(err as Error).message}`);
    }
  };

  const submitJobToEpson = async (
    blob: Blob,
    fileName: string,
    jobName: string,
    passLabel: string
  ) => {
    const isImageFile = /\.(jpe?g|png)$/i.test(fileName);
    const effectivePrintMode = isImageFile
      ? 'photo'
      : fileName.toLowerCase().endsWith('.pdf')
        ? 'document'
        : printer.printMode;
    const printSettings = buildEpsonPrintSettings(printer);
    const submitted = await epsonApiClient.printSheet({
      fileBlob: blob,
      fileName,
      jobName,
      printMode: effectivePrintMode,
      printSettings
    });

    const newJob: PrintQueueJob = {
      jobId: submitted.jobId,
      jobName: submitted.jobName,
      printMode: submitted.printMode,
      status: submitted.status,
      passLabel,
      sizeBytes: submitted.sizeBytes,
      createdAt: new Date().toLocaleTimeString()
    };

    setJobs((prev) => [newJob, ...prev]);
    appendLog(
      `Submitted "${submitted.jobName}" (${passLabel}, ${Math.round(
        submitted.sizeBytes / 1024
      )} KB) → jobId ${submitted.jobId}`
    );
  };

  const handleRipAndPrint = async () => {
    if (artworks.length === 0) return;
    setIsPrinting(true);
    try {
      if (printer.printPassMode === 'two-pass') {
        const whiteSheet = await renderMediaSheetForPrint({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: 'white',
          opaqueBackground: true
        });
        await submitJobToEpson(
          whiteSheet.blob,
          whiteSheet.fileName,
          `RIP-White-${artworks[0].name}`,
          'Pass 1: White Plate'
        );

        const colorSheet = await renderMediaSheetForPrint({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: 'color',
          opaqueBackground: true
        });
        await submitJobToEpson(
          colorSheet.blob,
          colorSheet.fileName,
          `RIP-Color-${artworks[0].name}`,
          'Pass 2: Color Layer'
        );
      } else {
        const composite = await renderMediaSheetForPrint({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: 'combined',
          opaqueBackground: true
        });
        await submitJobToEpson(
          composite.blob,
          composite.fileName,
          `RIP-${artworks[0].name}`,
          `Composite (${composite.effectiveDpi} DPI)`
        );
      }
    } catch (err) {
      const msg = (err as Error).message;
      appendLog(`Print failed: ${msg}`);
      if (msg.toLowerCase().includes('authenticated') || msg.includes('401')) {
        setIsConnectModalOpen(true);
      }
    } finally {
      setIsPrinting(false);
    }
  };

  const handlePrintNozzleCheck = async () => {
    setIsPrinting(true);
    try {
      const blob = await renderNozzleCheckSheet(
        printer.channelMap,
        printer.driverPresetId
      );
      await submitJobToEpson(
        blob,
        'nozzle-check.png',
        'AcroRIP-Nozzle-Check',
        'Nozzle Check'
      );
    } catch (err) {
      appendLog(`Nozzle check failed: ${(err as Error).message}`);
      setIsConnectModalOpen(true);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleExportFormat = async (
    format: ExportFormat | 'white-mask'
  ) => {
    if (artworks.length === 0) return;
    try {
      let result: { blob: Blob; fileName: string };

      if (format === 'svg') {
        result = await exportMediaSheetToSvg({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: viewMode
        });
      } else if (format === 'psd') {
        result = await exportMediaSheetToPsd({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: viewMode
        });
      } else if (format === 'white-mask') {
        result = await renderMediaSheetForPrint({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: 'white',
          format: 'png'
        });
      } else {
        result = await renderMediaSheetForPrint({
          artworks,
          imageCache: imageCacheRef.current,
          printer,
          layout,
          color,
          white,
          pass: 'combined',
          format
        });
      }

      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.fileName;
      anchor.click();
      URL.revokeObjectURL(url);
      appendLog(
        `Exported ${format.toUpperCase()} (${result.fileName}, ${Math.round(
          result.blob.size / 1024
        )} KB).`
      );
    } catch (err) {
      appendLog(`Export (${format}) failed: ${(err as Error).message}`);
    }
  };

  const handleRefreshJob = async (jobId: string) => {
    try {
      const status = await epsonApiClient.getJobStatus(jobId);
      setJobs((prev) =>
        prev.map((j) =>
          j.jobId === jobId
            ? {
                ...j,
                status: status.status,
                totalPages: status.totalPages,
                updateDate: status.updateDate
              }
            : j
        )
      );
      appendLog(`Job ${jobId} status: ${status.status}`);
    } catch (err) {
      appendLog(`Job status error (${jobId}): ${(err as Error).message}`);
    }
  };

  const handleReprintJob = async (jobId: string) => {
    try {
      const dup = await epsonApiClient.duplicateAndPrintJob({
        fromJobId: jobId,
        printSettings: buildEpsonPrintSettings(printer)
      });
      await epsonApiClient.executeJobAction(dup.jobId, 'print');
      setJobs((prev) => [
        {
          jobId: dup.jobId,
          jobName: `Reprint-${jobId.slice(0, 8)}`,
          printMode: printer.printMode,
          status: 'submitted',
          passLabel: 'Copy Reprint',
          createdAt: new Date().toLocaleTimeString()
        },
        ...prev
      ]);
      appendLog(`Duplicated & reprinted ${jobId} as ${dup.jobId}`);
    } catch (err) {
      appendLog(`Reprint error: ${(err as Error).message}`);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await epsonApiClient.executeJobAction(jobId, 'cancel');
      setJobs((prev) =>
        prev.map((j) => (j.jobId === jobId ? { ...j, status: 'canceled' } : j))
      );
      appendLog(`Canceled job ${jobId}.`);
    } catch (err) {
      appendLog(`Cancel error (${jobId}): ${(err as Error).message}`);
    }
  };

  const handleFetchWebhooks = async () => {
    try {
      const res = await epsonApiClient.getNotifications(true);
      setWebhookEvents(res.recentWebhookEvents ?? []);
      appendLog(
        `Synced notifications (${res.recentWebhookEvents?.length ?? 0} recent webhook events).`
      );
    } catch (err) {
      appendLog(`Notification sync error: ${(err as Error).message}`);
    }
  };

  const handleExportPreset = () => {
    const preset: RipWorkspacePreset = {
      version: 1,
      unit,
      substrate,
      layout,
      printer,
      color,
      white
    };
    const blob = new Blob([JSON.stringify(preset, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acrorip-preset-${printer.driverPresetId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    appendLog('Exported RIP workspace preset JSON.');
  };

  const handleImportPreset = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as RipWorkspacePreset;
        if (parsed.version !== 1) throw new Error('Invalid preset version.');
        setUnit(parsed.unit);
        setSubstrate(parsed.substrate);
        setLayout(parsed.layout);
        setPrinter(parsed.printer);
        setColor(parsed.color);
        setWhite(parsed.white);
        appendLog(`Imported RIP preset "${file.name}".`);
      } catch (err) {
        appendLog(`Preset import failed: ${(err as Error).message}`);
      }
    };
    reader.readAsText(file);
  };

  const persistTemplates = useCallback((nextTemplates: WorkTemplate[]) => {
    setWorkTemplates(nextTemplates);
    const savedOk = saveWorkTemplatesToStorage(nextTemplates);
    if (!savedOk) {
      appendLog('Warning: Browser localStorage quota exceeded while saving template.');
    }
  }, [appendLog]);

  const handleSaveNewTemplate = useCallback(
    (name: string) => {
      const tpl = createWorkTemplate({
        name,
        unit,
        viewMode,
        substrate,
        zoom,
        layout,
        printer,
        color,
        white,
        artworks
      });
      persistTemplates([tpl, ...workTemplates]);
      setActiveTemplateId(tpl.id);
      appendLog(`Saved work template "${tpl.name}" (${tpl.artworks.length} layer(s)).`);
    },
    [
      unit,
      viewMode,
      substrate,
      zoom,
      layout,
      printer,
      color,
      white,
      artworks,
      workTemplates,
      persistTemplates,
      appendLog
    ]
  );

  const handleUpdateActiveTemplate = useCallback(() => {
    if (!activeTemplateId) return;
    const now = new Date().toISOString();
    const next = workTemplates.map((t) =>
      t.id === activeTemplateId
        ? {
            ...t,
            updatedAt: now,
            unit,
            viewMode,
            substrate,
            zoom,
            layout: { ...layout },
            printer: { ...printer, channelMap: [...printer.channelMap] },
            color: { ...color },
            white: { ...white },
            artworks: artworks.map((a) => ({ ...a }))
          }
        : t
    );
    persistTemplates(next);
    appendLog('Updated active work template.');
  }, [
    activeTemplateId,
    workTemplates,
    unit,
    viewMode,
    substrate,
    zoom,
    layout,
    printer,
    color,
    white,
    artworks,
    persistTemplates,
    appendLog
  ]);

  const handleLoadTemplate = useCallback(
    async (idOrName: string) => {
      const target = findWorkTemplate(workTemplates, idOrName);
      if (!target) {
        appendLog(`Template "${idOrName}" not found.`);
        return;
      }

      for (const art of target.artworks) {
        if (!imageCacheRef.current.has(art.id)) {
          try {
            const imgEl = await loadImageElement(art.src);
            imageCacheRef.current.set(art.id, imgEl);
          } catch {
            // Skip broken image source
          }
        }
      }
      setImageCacheTick((n) => n + 1);
      setUnit(target.unit);
      setViewMode(target.viewMode);
      setSubstrate(target.substrate);
      setZoom(target.zoom);
      setLayout({ ...target.layout });
      setPrinter({ ...target.printer, channelMap: [...target.printer.channelMap] });
      setColor({ ...target.color });
      setWhite({ ...target.white });
      commitArtworks(() => target.artworks.map((a) => ({ ...a })));
      setSelectedId(target.artworks[0]?.id ?? null);
      setSelectedIds(target.artworks[0]?.id ? [target.artworks[0].id] : []);
      setActiveTemplateId(target.id);
      appendLog(`Loaded work template "${target.name}".`);
    },
    [workTemplates, commitArtworks, appendLog]
  );

  const handleDuplicateTemplate = useCallback(
    (idOrName: string) => {
      const target = findWorkTemplate(workTemplates, idOrName);
      if (!target) return;
      const { templates: next, duplicated } = duplicateWorkTemplate(
        workTemplates,
        target.id
      );
      if (!duplicated) return;
      persistTemplates(next);
      appendLog(`Duplicated template "${target.name}" → "${duplicated.name}".`);
    },
    [workTemplates, persistTemplates, appendLog]
  );

  const handleRenameTemplate = useCallback(
    (idOrName: string, nextName: string) => {
      const target = findWorkTemplate(workTemplates, idOrName);
      if (!target) return;
      const next = renameWorkTemplate(workTemplates, target.id, nextName);
      persistTemplates(next);
      appendLog(`Renamed template "${target.name}" → "${nextName.trim()}".`);
    },
    [workTemplates, persistTemplates, appendLog]
  );

  const handleDeleteTemplate = useCallback(
    (id: string) => {
      const next = deleteWorkTemplate(workTemplates, id);
      persistTemplates(next);
      if (activeTemplateId === id) {
        setActiveTemplateId(null);
      }
      appendLog('Deleted work template.');
    },
    [workTemplates, activeTemplateId, persistTemplates, appendLog]
  );

  const handleFillPlaceholderWithFile = useCallback(
    async (slotId: string, file: File) => {
      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      if (!dataUrl) return;

      const imgEl = await loadImageElement(dataUrl);
      imageCacheRef.current.set(slotId, imgEl);
      setImageCacheTick((n) => n + 1);

      commitArtworks((prev) =>
        prev.map((item) =>
          item.id === slotId
            ? {
                ...item,
                name: file.name,
                src: dataUrl,
                naturalWidth: imgEl.naturalWidth || 900,
                naturalHeight: imgEl.naturalHeight || 720,
                isPlaceholder: false,
                cropState: { scale: 1, offsetX: 0, offsetY: 0 }
              }
            : item
        )
      );
      appendLog(`Placed "${file.name}" into locked Photo Layout placer.`);
    },
    [commitArtworks, appendLog]
  );

  const handleApplyPhotoLayout = useCallback(
    async (options: {
      preset: PhotoLayoutPreset;
      marginMm: number;
      gapMm: number;
      uploadedFiles?: FileList;
      replaceExisting: boolean;
      lockPlacers?: boolean;
      createEmptyPlacers?: boolean;
    }) => {
      const boxes = computePhotoLayoutBoxes({
        preset: options.preset,
        mediaWidthMm,
        mediaHeightMm,
        marginMm: options.marginMm,
        gapMm: options.gapMm
      });

      const lockSlots = options.lockPlacers ?? true;

      if (options.createEmptyPlacers && !options.uploadedFiles?.length) {
        const placers: ArtworkItem[] = boxes.map((box, index) => ({
          id: makeId(),
          name: `Photo Placer ${index + 1}`,
          src: '',
          naturalWidth: 900,
          naturalHeight: 900,
          xMm: box.xMm,
          yMm: box.yMm,
          widthMm: box.widthMm,
          heightMm: box.heightMm,
          rotationDeg: 0,
          mirrorX: false,
          mirrorY: false,
          lockAspect: false,
          visible: true,
          locked: lockSlots,
          isPlaceholder: true,
          placeholderLabel: `Slot ${index + 1} (${box.widthMm}×${box.heightMm}mm)`
        }));

        commitArtworks((prev) =>
          options.replaceExisting ? placers : [...prev, ...placers]
        );
        setSelectedId(placers[0]?.id ?? null);
        setSelectedIds(placers.map((p) => p.id));
        appendLog(
          `Created ${placers.length} locked Canva image placers (${options.preset.name}).`
        );
        return;
      }

      const sources: Array<{
        src: string;
        name: string;
        naturalWidth: number;
        naturalHeight: number;
        imgEl: HTMLImageElement;
      }> = [];

      if (options.uploadedFiles?.length) {
        for (const file of Array.from(options.uploadedFiles)) {
          const dataUrl = await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          });
          if (!dataUrl) continue;
          const imgEl = await loadImageElement(dataUrl);
          sources.push({
            src: dataUrl,
            name: file.name,
            naturalWidth: imgEl.naturalWidth || 900,
            naturalHeight: imgEl.naturalHeight || 720,
            imgEl
          });
        }
      } else {
        for (const art of artworks) {
          if (art.isPlaceholder) continue;
          const imgEl = imageCacheRef.current.get(art.id);
          if (!imgEl) continue;
          sources.push({
            src: art.src,
            name: art.name,
            naturalWidth: art.naturalWidth,
            naturalHeight: art.naturalHeight,
            imgEl
          });
        }
      }

      if (sources.length === 0) {
        appendLog('Photo Layout skipped: load or select at least one photo.');
        return;
      }

      const placed: ArtworkItem[] = boxes.map((box, index) => {
        const srcItem = sources[index % sources.length];
        const id = makeId();
        imageCacheRef.current.set(id, srcItem.imgEl);
        return {
          id,
          name: `${srcItem.name} (Slot ${index + 1})`,
          src: srcItem.src,
          naturalWidth: srcItem.naturalWidth,
          naturalHeight: srcItem.naturalHeight,
          xMm: box.xMm,
          yMm: box.yMm,
          widthMm: box.widthMm,
          heightMm: box.heightMm,
          rotationDeg: 0,
          mirrorX: false,
          mirrorY: false,
          lockAspect: false,
          visible: true,
          locked: lockSlots,
          cropState: { scale: 1, offsetX: 0, offsetY: 0 }
        };
      });

      setImageCacheTick((n) => n + 1);
      commitArtworks((prev) =>
        options.replaceExisting ? placed : [...prev, ...placed]
      );
      setSelectedId(placed[0]?.id ?? null);
      setSelectedIds(placed.map((p) => p.id));
      appendLog(
        `Applied Photo Layout "${options.preset.name}" (${placed.length} slots${lockSlots ? ', locked' : ''}).`
      );
    },
    [artworks, mediaWidthMm, mediaHeightMm, commitArtworks, appendLog]
  );

  const mcpCommandHandlersRef = useRef<{
    handleLoadSample: () => Promise<void>;
    addImageDataUrl: (src: string, name: string) => Promise<void>;
    updateSelectedArtwork: (patch: Partial<ArtworkItem>) => void;
    handleAutoTile: () => void;
    handleDuplicateSelected: () => void;
    handleGroupSelected: () => void;
    handleUngroupSelected: () => void;
    handleSelectAll: () => void;
    handleToggleLockSelected: () => void;
    handleMoveLayer: (direction: 'front' | 'back' | 'forward' | 'backward') => void;
    handleUndo: () => void;
    handleRedo: () => void;
    handleExportFormat: (format: ExportFormat | 'white-mask') => Promise<void>;
    handleSaveNewTemplate: (name: string) => void;
    handleLoadTemplate: (idOrName: string) => Promise<void>;
    handleDuplicateTemplate: (idOrName: string) => void;
    handleRenameTemplate: (idOrName: string, nextName: string) => void;
    handleApplyPhotoLayoutById: (
      layoutId: string,
      marginMm?: number,
      gapMm?: number,
      createEmptyPlacers?: boolean,
      lockPlacers?: boolean
    ) => Promise<void>;
    handleSetPlacerCrop: (patch: {
      scale?: number;
      offsetX?: number;
      offsetY?: number;
      reset?: boolean;
    }) => void;
    handleRipAndPrint: () => Promise<void>;
    appendLog: (entry: string) => void;
  }>({
    handleLoadSample,
    addImageDataUrl,
    updateSelectedArtwork,
    handleAutoTile,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    handleSelectAll: () => {
      const visibleIds = artworks.filter((a) => a.visible).map((a) => a.id);
      setSelectedIds(visibleIds);
      setSelectedId(visibleIds[0] ?? null);
    },
    handleToggleLockSelected,
    handleMoveLayer,
    handleUndo,
    handleRedo,
    handleExportFormat,
    handleSaveNewTemplate,
    handleLoadTemplate,
    handleDuplicateTemplate,
    handleRenameTemplate,
    handleApplyPhotoLayoutById: async (
      layoutId: string,
      marginMm = 8,
      gapMm = 4,
      createEmptyPlacers = false,
      lockPlacers = true
    ) => {
      const preset = PHOTO_LAYOUT_PRESETS.find((p) => p.id === layoutId);
      if (preset) {
        await handleApplyPhotoLayout({
          preset,
          marginMm,
          gapMm,
          replaceExisting: true,
          createEmptyPlacers,
          lockPlacers
        });
      }
    },
    handleSetPlacerCrop: (patch) => {
      const current = selectedArtwork?.cropState ?? {
        scale: 1,
        offsetX: 0,
        offsetY: 0
      };
      updateSelectedArtwork({
        cropState: patch.reset
          ? { scale: 1, offsetX: 0, offsetY: 0 }
          : {
              scale: patch.scale ?? current.scale,
              offsetX: patch.offsetX ?? current.offsetX,
              offsetY: patch.offsetY ?? current.offsetY
            }
      });
    },
    handleRipAndPrint,
    appendLog
  });

  useEffect(() => {
    mcpCommandHandlersRef.current = {
      handleLoadSample,
      addImageDataUrl,
      updateSelectedArtwork,
      handleAutoTile,
      handleDuplicateSelected,
      handleGroupSelected,
      handleUngroupSelected,
      handleSelectAll: () => {
        const visibleIds = artworks.filter((a) => a.visible).map((a) => a.id);
        setSelectedIds(visibleIds);
        setSelectedId(visibleIds[0] ?? null);
      },
      handleToggleLockSelected,
      handleMoveLayer,
      handleUndo,
      handleRedo,
      handleExportFormat,
      handleSaveNewTemplate,
      handleLoadTemplate,
      handleDuplicateTemplate,
      handleRenameTemplate,
      handleApplyPhotoLayoutById: async (
        layoutId: string,
        marginMm = 8,
        gapMm = 4,
        createEmptyPlacers = false,
        lockPlacers = true
      ) => {
        const preset = PHOTO_LAYOUT_PRESETS.find((p) => p.id === layoutId);
        if (preset) {
          await handleApplyPhotoLayout({
            preset,
            marginMm,
            gapMm,
            replaceExisting: true,
            createEmptyPlacers,
            lockPlacers
          });
        }
      },
      handleSetPlacerCrop: (patch) => {
        const current = selectedArtwork?.cropState ?? {
          scale: 1,
          offsetX: 0,
          offsetY: 0
        };
        updateSelectedArtwork({
          cropState: patch.reset
            ? { scale: 1, offsetX: 0, offsetY: 0 }
            : {
                scale: patch.scale ?? current.scale,
                offsetX: patch.offsetX ?? current.offsetX,
                offsetY: patch.offsetY ?? current.offsetY
              }
        });
      },
      handleRipAndPrint,
      appendLog
    };
  });

  useEffect(() => {
    const eventSource = new EventSource('/api/mcp/events');

    eventSource.onmessage = (event) => {
      try {
        const envelope = JSON.parse(event.data) as RipCanvasEnvelope;
        const { command } = envelope;
        const handlers = mcpCommandHandlersRef.current;

        handlers.appendLog(`[MCP SSE] ${command.type}`);

        switch (command.type) {
          case 'load_sample_artwork':
            void handlers.handleLoadSample();
            break;
          case 'load_image_url':
            void handlers.addImageDataUrl(
              command.payload.url,
              command.payload.name || 'mcp-image.png'
            );
            break;
          case 'update_artwork_transform':
            handlers.updateSelectedArtwork(command.payload);
            break;
          case 'update_color_settings':
            setColor((prev) => ({ ...prev, ...command.payload }));
            break;
          case 'update_white_settings':
            setWhite((prev) => ({ ...prev, ...command.payload }));
            break;
          case 'update_printer_settings':
            setPrinter((prev) => ({ ...prev, ...command.payload }));
            break;
          case 'set_view_mode':
            setViewMode(command.payload.viewMode);
            break;
          case 'set_substrate':
            setSubstrate(command.payload.substrate);
            break;
          case 'auto_tile_artwork':
            setLayout((prev) => ({
              ...prev,
              ...(command.payload.rows !== undefined
                ? { tileRows: command.payload.rows }
                : {}),
              ...(command.payload.cols !== undefined
                ? { tileCols: command.payload.cols }
                : {}),
              ...(command.payload.gapXMm !== undefined
                ? { tileGapXMm: command.payload.gapXMm }
                : {}),
              ...(command.payload.gapYMm !== undefined
                ? { tileGapYMm: command.payload.gapYMm }
                : {})
            }));
            window.setTimeout(() => handlers.handleAutoTile(), 0);
            break;
          case 'smart_duplicate':
            handlers.handleDuplicateSelected();
            break;
          case 'group_layers':
            handlers.handleGroupSelected();
            break;
          case 'ungroup_layers':
            handlers.handleUngroupSelected();
            break;
          case 'select_all_layers':
            handlers.handleSelectAll();
            break;
          case 'toggle_lock_layer':
            handlers.handleToggleLockSelected();
            break;
          case 'reorder_layer':
            handlers.handleMoveLayer(command.payload.direction);
            break;
          case 'undo_canvas':
            handlers.handleUndo();
            break;
          case 'redo_canvas':
            handlers.handleRedo();
            break;
          case 'export_rip_sheet':
            void handlers.handleExportFormat(command.payload.format);
            break;
          case 'save_work_template':
            handlers.handleSaveNewTemplate(command.payload.name);
            break;
          case 'load_work_template':
            void handlers.handleLoadTemplate(command.payload.nameOrId);
            break;
          case 'duplicate_work_template':
            handlers.handleDuplicateTemplate(command.payload.nameOrId);
            break;
          case 'rename_work_template':
            handlers.handleRenameTemplate(
              command.payload.nameOrId,
              command.payload.newName
            );
            break;
          case 'apply_photo_layout':
            void handlers.handleApplyPhotoLayoutById(
              command.payload.layoutId,
              command.payload.marginMm,
              command.payload.gapMm,
              command.payload.createEmptyPlacers,
              command.payload.lockPlacers
            );
            break;
          case 'set_placer_crop':
            handlers.handleSetPlacerCrop(command.payload);
            break;
          case 'trigger_rip_print':
            void handlers.handleRipAndPrint();
            break;
        }
      } catch {
        // Ignore non-JSON keepalive frames
      }
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#d8dee6]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.psd,image/vnd.adobe.photoshop"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={placeholderFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const slotId = pendingPlaceholderIdRef.current;
          if (file && slotId) {
            void handleFillPlaceholderWithFile(slotId, file);
          }
          pendingPlaceholderIdRef.current = null;
          e.target.value = '';
        }}
      />
      <input
        ref={presetInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleImportPreset(file);
            e.target.value = '';
          }
        }}
      />

      <RipTopToolbar
        unit={unit}
        onUnitChange={setUnit}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        substrate={substrate}
        onSubstrateChange={setSubstrate}
        zoom={zoom}
        onZoomChange={setZoom}
        onFitZoom={() => setZoom(0.75)}
        copies={printer.copies}
        onCopiesChange={(copies) =>
          setPrinter((prev) => ({ ...prev, copies }))
        }
        onOpenFiles={() => fileInputRef.current?.click()}
        onLoadSampleArtwork={handleLoadSample}
        onExportPreset={handleExportPreset}
        onImportPreset={() => presetInputRef.current?.click()}
        onResetWorkspace={() => {
          setLayout(DEFAULT_LAYOUT_SETTINGS);
          setPrinter(DEFAULT_PRINTER_SETTINGS);
          setColor(DEFAULT_COLOR_SETTINGS);
          setWhite(DEFAULT_WHITE_SETTINGS);
          appendLog('Reset Layout, Printer, Color, and White settings to defaults.');
        }}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        templateCount={workTemplates.length}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        brandKitCount={brandKits.length}
        onOpenBrandKit={() => setIsBrandKitOpen(true)}
        onOpenPhotoLayout={() => setIsPhotoLayoutOpen(true)}
        onOpenConnectModal={() => setIsConnectModalOpen(true)}
        onExportFormat={(fmt) => void handleExportFormat(fmt)}
        onPrintNow={handleRipAndPrint}
        isPrinting={isPrinting}
        hasArtworks={artworks.some((a) => a.visible)}
        authStatus={authStatus}
        deviceInfo={deviceInfo}
      />

      <div className="flex min-h-0 flex-1">
        <RipLeftToolStrip
          hasSelection={selectedIds.length > 0 || Boolean(selectedArtwork)}
          canGroup={selectedIds.length >= 2}
          canUngroup={artworks.some(
            (a) => selectedIds.includes(a.id) && Boolean(a.groupId)
          )}
          isLocked={Boolean(selectedArtwork?.locked)}
          isMirroredX={Boolean(selectedArtwork?.mirrorX)}
          onAddArtwork={() => fileInputRef.current?.click()}
          onDuplicate={handleDuplicateSelected}
          onGroup={handleGroupSelected}
          onUngroup={handleUngroupSelected}
          onToggleLock={() => handleToggleLockSelected()}
          onBringForward={() => handleMoveLayer('forward')}
          onSendBackward={() => handleMoveLayer('backward')}
          onToggleMirrorX={() =>
            selectedArtwork &&
            updateSelectedArtwork({ mirrorX: !selectedArtwork.mirrorX })
          }
          onToggleMirrorY={() =>
            selectedArtwork &&
            updateSelectedArtwork({ mirrorY: !selectedArtwork.mirrorY })
          }
          onRotate90={() =>
            selectedArtwork &&
            updateSelectedArtwork({
              rotationDeg: (((selectedArtwork.rotationDeg + 90) % 360) as
                | 0
                | 90
                | 180
                | 270)
            })
          }
          onCenterH={() =>
            selectedArtwork &&
            updateSelectedArtwork({
              xMm: Number(((mediaWidthMm - selectedArtwork.widthMm) / 2).toFixed(1))
            })
          }
          onCenterV={() =>
            selectedArtwork &&
            updateSelectedArtwork({
              yMm: Number(((mediaHeightMm - selectedArtwork.heightMm) / 2).toFixed(1))
            })
          }
          onFitToMargins={() => {
            if (!selectedArtwork) return;
            const availW = Math.max(
              10,
              mediaWidthMm - layout.marginLeftMm - layout.marginRightMm
            );
            const availH = Math.max(
              10,
              mediaHeightMm - layout.marginTopMm - layout.marginBottomMm
            );
            const ratio =
              selectedArtwork.widthMm / Math.max(1, selectedArtwork.heightMm);
            let nextW = availW;
            let nextH = nextW / ratio;
            if (nextH > availH) {
              nextH = availH;
              nextW = nextH * ratio;
            }
            updateSelectedArtwork({
              xMm: layout.marginLeftMm,
              yMm: layout.marginTopMm,
              widthMm: Number(nextW.toFixed(1)),
              heightMm: Number(nextH.toFixed(1))
            });
          }}
          onAutoTile={handleAutoTile}
          onDelete={() => handleDeleteArtwork()}
        />

        <RipMediaCanvas
          artworks={artworks}
          imageCache={imageCacheRef.current}
          selectedId={selectedId}
          selectedIds={selectedIds}
          onSelectArtwork={handleSelectArtwork}
          onUpdateArtwork={updateArtworkById}
          onMoveArtworks={handleMoveArtworks}
          onDropFiles={handleFilesSelected}
          onRequestFillPlaceholder={(slotId) => {
            pendingPlaceholderIdRef.current = slotId;
            placeholderFileInputRef.current?.click();
          }}
          onDropFileOnPlaceholder={(slotId, file) =>
            void handleFillPlaceholderWithFile(slotId, file)
          }
          onLoadSampleArtwork={handleLoadSample}
          mediaWidthMm={mediaWidthMm}
          mediaHeightMm={mediaHeightMm}
          layout={layout}
          borderless={printer.borderless}
          unit={unit}
          zoom={zoom}
          substrate={substrate}
          viewMode={viewMode}
          color={color}
          white={white}
        />

        <RipInspectorPanel activeTab={activeTab} onTabChange={setActiveTab}>
          {activeTab === 'layout' && (
            <LayoutTab
              selectedArtwork={selectedArtwork}
              unit={unit}
              layout={layout}
              printer={printer}
              mediaWidthMm={mediaWidthMm}
              mediaHeightMm={mediaHeightMm}
              onUpdateArtwork={updateSelectedArtwork}
              onUpdateLayout={(patch) =>
                setLayout((prev) => ({ ...prev, ...patch }))
              }
              onCenterH={() =>
                selectedArtwork &&
                updateSelectedArtwork({
                  xMm: Number(
                    ((mediaWidthMm - selectedArtwork.widthMm) / 2).toFixed(1)
                  )
                })
              }
              onCenterV={() =>
                selectedArtwork &&
                updateSelectedArtwork({
                  yMm: Number(
                    ((mediaHeightMm - selectedArtwork.heightMm) / 2).toFixed(1)
                  )
                })
              }
              onFitToMargins={() => {
                if (!selectedArtwork) return;
                const availW = Math.max(
                  10,
                  mediaWidthMm - layout.marginLeftMm - layout.marginRightMm
                );
                const ratio =
                  selectedArtwork.widthMm / Math.max(1, selectedArtwork.heightMm);
                updateSelectedArtwork({
                  xMm: layout.marginLeftMm,
                  yMm: layout.marginTopMm,
                  widthMm: Number(availW.toFixed(1)),
                  heightMm: Number((availW / ratio).toFixed(1))
                });
              }}
              onResetOriginalSize={() => {
                if (!selectedArtwork) return;
                updateSelectedArtwork({
                  widthMm: Number(
                    pxToMm(selectedArtwork.naturalWidth, 300).toFixed(1)
                  ),
                  heightMm: Number(
                    pxToMm(selectedArtwork.naturalHeight, 300).toFixed(1)
                  )
                });
              }}
              onAutoTile={handleAutoTile}
            />
          )}

          {activeTab === 'printer' && (
            <PrinterTab
              printer={printer}
              deviceInfo={deviceInfo}
              capabilities={capabilities}
              isSyncingCapabilities={isSyncingCapabilities}
              onUpdatePrinter={(patch) =>
                setPrinter((prev) => ({ ...prev, ...patch }))
              }
              onSyncCapabilities={handleSyncCapabilities}
              onApplyDeviceDefaults={handleApplyDeviceDefaults}
              onPrintNozzleCheck={handlePrintNozzleCheck}
              onExportFormat={(fmt) => void handleExportFormat(fmt)}
            />
          )}

          {activeTab === 'color' && (
            <ColorTab
              color={color}
              onUpdateColor={(patch) =>
                setColor((prev) => ({ ...prev, ...patch }))
              }
            />
          )}

          {activeTab === 'white' && (
            <WhiteTab
              white={white}
              viewMode={viewMode}
              onUpdateWhite={(patch) =>
                setWhite((prev) => ({ ...prev, ...patch }))
              }
              onToggleViewWhite={() =>
                setViewMode((prev) => (prev === 'white' ? 'combined' : 'white'))
              }
            />
          )}
        </RipInspectorPanel>
      </div>

      <RipBottomDock
        artworks={artworks}
        selectedIds={selectedIds}
        unit={unit}
        jobs={jobs}
        logs={logs}
        webhookEvents={webhookEvents}
        onSelectArtwork={handleSelectArtwork}
        onToggleVisibility={(id) =>
          commitArtworks((prev) =>
            prev.map((a) => (a.id === id ? { ...a, visible: !a.visible } : a))
          )
        }
        onToggleLock={(id) => handleToggleLockSelected(id)}
        onMoveLayer={(id, dir) => handleMoveLayer(dir, id)}
        onRemoveArtwork={(id) => handleDeleteArtwork(id)}
        onRefreshJob={handleRefreshJob}
        onReprintJob={handleReprintJob}
        onCancelJob={handleCancelJob}
        onFetchWebhooks={handleFetchWebhooks}
      />

      <EpsonConnectModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        authStatus={authStatus}
        deviceInfo={deviceInfo}
        onRefreshState={refreshBackendState}
        onLog={appendLog}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      <TemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        templates={workTemplates}
        activeTemplateId={activeTemplateId}
        onSaveNew={handleSaveNewTemplate}
        onUpdateActive={handleUpdateActiveTemplate}
        onLoad={(id) => void handleLoadTemplate(id)}
        onDuplicate={handleDuplicateTemplate}
        onRename={handleRenameTemplate}
        onDelete={handleDeleteTemplate}
      />

      <PhotoLayoutModal
        isOpen={isPhotoLayoutOpen}
        onClose={() => setIsPhotoLayoutOpen(false)}
        hasCanvasArtworks={artworks.length > 0}
        onApplyLayout={(opts) => void handleApplyPhotoLayout(opts)}
      />

      <BrandKitModal
        isOpen={isBrandKitOpen}
        onClose={() => setIsBrandKitOpen(false)}
        kits={brandKits}
        activeKitId={activeBrandKitId}
        onSelectKit={setActiveBrandKitId}
        onCreateKit={(name) => {
          const { kits: next, created } = createBrandKit(brandKits, name);
          persistBrandKits(next);
          setActiveBrandKitId(created.id);
          appendLog(`Created Brand Kit "${created.name}".`);
        }}
        onDuplicateKit={(id) => {
          const { kits: next, duplicated } = duplicateBrandKit(brandKits, id);
          if (!duplicated) return;
          persistBrandKits(next);
          setActiveBrandKitId(duplicated.id);
          appendLog(`Duplicated Brand Kit → "${duplicated.name}".`);
        }}
        onRenameKit={(id, nextName) => {
          persistBrandKits(renameBrandKit(brandKits, id, nextName));
          appendLog(`Renamed Brand Kit to "${nextName.trim()}".`);
        }}
        onDeleteKit={(id) => {
          const next = deleteBrandKit(brandKits, id);
          persistBrandKits(next);
          if (activeBrandKitId === id) {
            setActiveBrandKitId(next[0]?.id ?? '');
          }
          appendLog('Deleted Brand Kit.');
        }}
        onAddImageAssets={async (kitId, category: BrandImageCategory, files) => {
          let next = brandKits;
          for (const file of Array.from(files)) {
            const dataUrl = await new Promise<string | null>((resolve) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve(typeof reader.result === 'string' ? reader.result : null);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(file);
            });
            if (!dataUrl) continue;
            const imgEl = await loadImageElement(dataUrl);
            next = addBrandImageAsset(next, kitId, {
              name: file.name,
              category,
              src: dataUrl,
              naturalWidth: imgEl.naturalWidth || 800,
              naturalHeight: imgEl.naturalHeight || 800,
              tags: []
            });
          }
          persistBrandKits(next);
          appendLog(`Added ${files.length} asset(s) to Brand Kit (${category}).`);
        }}
        onRemoveImageAsset={(kitId, category, assetId) => {
          persistBrandKits(removeBrandImageAsset(brandKits, kitId, category, assetId));
        }}
        onAddColorSwatch={(kitId, swatch) => {
          persistBrandKits(addBrandColorSwatch(brandKits, kitId, swatch));
        }}
        onRemoveColorSwatch={(kitId, swatchId) => {
          persistBrandKits(removeBrandColorSwatch(brandKits, kitId, swatchId));
        }}
        onAddFontPreset={(kitId, font) => {
          persistBrandKits(addBrandFontPreset(brandKits, kitId, font));
        }}
        onRemoveFontPreset={(kitId, fontId) => {
          persistBrandKits(removeBrandFontPreset(brandKits, kitId, fontId));
        }}
        onUpdateGuidelines={(kitId, patch) => {
          persistBrandKits(updateBrandGuidelines(brandKits, kitId, patch));
        }}
        hasSelectedPlaceholder={Boolean(selectedArtwork?.isPlaceholder)}
        onPlaceImageOnCanvas={async (asset, fillSelectedPlacer) => {
          if (fillSelectedPlacer && selectedArtwork?.isPlaceholder) {
            const imgEl = await loadImageElement(asset.src);
            imageCacheRef.current.set(selectedArtwork.id, imgEl);
            setImageCacheTick((n) => n + 1);
            commitArtworks((prev) =>
              prev.map((item) =>
                item.id === selectedArtwork.id
                  ? {
                      ...item,
                      name: asset.name,
                      src: asset.src,
                      naturalWidth: imgEl.naturalWidth || asset.naturalWidth,
                      naturalHeight: imgEl.naturalHeight || asset.naturalHeight,
                      isPlaceholder: false,
                      cropState: { scale: 1, offsetX: 0, offsetY: 0 }
                    }
                  : item
              )
            );
            appendLog(`Filled placer with Brand Kit asset "${asset.name}".`);
            return;
          }
          await addImageDataUrl(asset.src, asset.name);
        }}
        onPlaceFontOnCanvas={async (font) => {
          const dataUrl = renderBrandFontStampDataUrl(font);
          if (dataUrl) {
            await addImageDataUrl(dataUrl, `${font.label}.png`);
          }
        }}
        onPlaceColorOnCanvas={async (swatch) => {
          const dataUrl = renderBrandColorSwatchDataUrl(swatch);
          if (dataUrl) {
            await addImageDataUrl(dataUrl, `${swatch.name} (${swatch.hex}).png`);
          }
        }}
      />
    </div>
  );
}
