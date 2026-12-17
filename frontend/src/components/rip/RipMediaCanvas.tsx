'use client';

import { ImagePlus, Lock, Upload } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { renderArtworkRipCanvas } from '@/lib/rip/canvasCompositor';
import {
  computeEffectiveDpi,
  formatUnitValue,
  mmToUnit
} from '@/lib/rip/paperSizes';
import {
  computeSnapAndGuides,
  type SnapGuideLine,
  type SpacingBadge
} from '@/lib/rip/smartLayout';
import type {
  ArtworkItem,
  ColorTabSettings,
  LayoutSettings,
  PlacerCropState,
  SubstrateMode,
  UnitSystem,
  ViewChannelMode,
  WhiteTabSettings
} from '@/lib/rip/types';

interface ArtworkRipCanvasProps {
  artwork: ArtworkItem;
  imageElement: HTMLImageElement | undefined;
  color: ColorTabSettings;
  white: WhiteTabSettings;
  viewMode: ViewChannelMode;
  pxWidth: number;
  pxHeight: number;
  liveCropState?: PlacerCropState;
  isInteracting?: boolean;
}

const ArtworkRipPreview = memo(function ArtworkRipPreview({
  artwork,
  imageElement,
  color,
  white,
  viewMode,
  pxWidth,
  pxHeight,
  liveCropState,
  isInteracting
}: ArtworkRipCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeCrop = liveCropState ?? artwork.cropState;

  useEffect(() => {
    if (!imageElement || !canvasRef.current || isInteracting) return;
    let cancelled = false;

    const rawW = Math.max(1, pxWidth * 1.5);
    const rawH = Math.max(1, pxHeight * 1.5);
    const capScale = Math.min(1, 900 / Math.max(rawW, rawH));
    const renderW = Math.max(24, Math.round(rawW * capScale));
    const renderH = Math.max(24, Math.round(rawH * capScale));

    const timer = window.setTimeout(async () => {
      try {
        const effectiveArtwork =
          liveCropState && liveCropState !== artwork.cropState
            ? { ...artwork, cropState: liveCropState }
            : artwork;
        const processed = await renderArtworkRipCanvas(
          effectiveArtwork,
          imageElement,
          {
            targetWidthPx: renderW,
            targetHeightPx: renderH,
            color,
            white,
            viewMode
          }
        );

        if (cancelled || !canvasRef.current) return;
        const target = canvasRef.current;
        target.width = processed.width;
        target.height = processed.height;
        const ctx = target.getContext('2d');
        ctx?.clearRect(0, 0, target.width, target.height);
        ctx?.drawImage(processed, 0, 0);
      } catch {
        // Ignore transient unload errors
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    artwork,
    imageElement,
    color,
    white,
    viewMode,
    pxWidth,
    pxHeight,
    liveCropState,
    isInteracting
  ]);

  if (isInteracting && activeCrop && artwork.src && imageElement) {
    const isQuarterTurn =
      artwork.rotationDeg === 90 || artwork.rotationDeg === 270;
    const boxW = isQuarterTurn ? pxHeight : pxWidth;
    const boxH = isQuarterTurn ? pxWidth : pxHeight;
    const imgAspect =
      imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
    const boxAspect = boxW / Math.max(1, boxH);
    const baseW = imgAspect > boxAspect ? boxH * imgAspect : boxW;
    const baseH = imgAspect > boxAspect ? boxH : boxW / imgAspect;
    const scale = Math.max(0.4, Math.min(5, activeCrop.scale));
    const panX = activeCrop.offsetX * boxW;
    const panY = activeCrop.offsetY * boxH;

    return (
      <div className="relative h-full w-full pointer-events-none">
        <img
          src={artwork.src}
          alt={artwork.name}
          draggable={false}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: `${baseW}px`,
            height: `${baseH}px`,
            maxWidth: 'none',
            maxHeight: 'none',
            transform: `translate3d(calc(-50% + ${panX}px), calc(-50% + ${panY}px), 0) scale(${
              (artwork.mirrorX ? -1 : 1) * scale
            }, ${(artwork.mirrorY ? -1 : 1) * scale}) rotate(${artwork.rotationDeg}deg)`,
            transformOrigin: 'center center'
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full pointer-events-none block"
    />
  );
});

interface RipMediaCanvasProps {
  artworks: ArtworkItem[];
  imageCache: Map<string, HTMLImageElement>;
  selectedId: string | null;
  selectedIds: string[];
  onSelectArtwork: (id: string | null, additive?: boolean) => void;
  onUpdateArtwork: (id: string, patch: Partial<ArtworkItem>) => void;
  onMoveArtworks: (updates: Array<{ id: string; xMm: number; yMm: number }>) => void;
  onDropFiles: (files: FileList) => void;
  onRequestFillPlaceholder: (slotId: string) => void;
  onDropFileOnPlaceholder: (slotId: string, file: File) => void;
  onLoadSampleArtwork: () => void;
  mediaWidthMm: number;
  mediaHeightMm: number;
  layout: LayoutSettings;
  borderless: boolean;
  unit: UnitSystem;
  zoom: number;
  substrate: SubstrateMode;
  viewMode: ViewChannelMode;
  color: ColorTabSettings;
  white: WhiteTabSettings;
}

const BASE_PX_PER_MM = 2.6;

export function RipMediaCanvas({
  artworks,
  imageCache,
  selectedId,
  selectedIds,
  onSelectArtwork,
  onUpdateArtwork,
  onMoveArtworks,
  onDropFiles,
  onRequestFillPlaceholder,
  onDropFileOnPlaceholder,
  onLoadSampleArtwork,
  mediaWidthMm,
  mediaHeightMm,
  layout,
  borderless,
  unit,
  zoom,
  substrate,
  viewMode,
  color,
  white
}: RipMediaCanvasProps) {
  const pxPerMm = BASE_PX_PER_MM * zoom;
  const pageWidthPx = Math.round(mediaWidthMm * pxPerMm);
  const pageHeightPx = Math.round(mediaHeightMm * pxPerMm);

  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'move' | 'resize' | 'pan-crop' | 'scale-crop';
    startClientX: number;
    startClientY: number;
    origXMm: number;
    origYMm: number;
    origWidthMm: number;
    origHeightMm: number;
    lockAspect: boolean;
    groupOrigins: Array<{ id: string; xMm: number; yMm: number }>;
    origCropScale?: number;
    origCropOffsetX?: number;
    origCropOffsetY?: number;
    cropSignX?: number;
    cropSignY?: number;
    resizeEdge?: { left: boolean; right: boolean; top: boolean; bottom: boolean };
  } | null>(null);
  const [liveCrop, setLiveCrop] = useState<{
    id: string;
    cropState: PlacerCropState;
  } | null>(null);
  const liveCropRef = useRef<{ id: string; cropState: PlacerCropState } | null>(null);
  const suppressBgClickRef = useRef(false);
  const artworksRef = useRef(artworks);
  artworksRef.current = artworks;
  const [isDragOver, setIsDragOver] = useState(false);
  const [activeGuides, setActiveGuides] = useState<SnapGuideLine[]>([]);
  const [activeSpacing, setActiveSpacing] = useState<SpacingBadge[]>([]);

  useEffect(() => {
    if (!dragState) return;

    const handleMove = (event: PointerEvent) => {
      if (
        Math.abs(event.clientX - dragState.startClientX) > 2 ||
        Math.abs(event.clientY - dragState.startClientY) > 2
      ) {
        suppressBgClickRef.current = true;
      }
      const dxMm = (event.clientX - dragState.startClientX) / pxPerMm;
      const dyMm = (event.clientY - dragState.startClientY) / pxPerMm;
      const currentArtworks = artworksRef.current;

      if (dragState.mode === 'move') {
        const rawX = Number((dragState.origXMm + dxMm).toFixed(1));
        const rawY = Number((dragState.origYMm + dyMm).toFixed(1));
        const movingItem = currentArtworks.find((a) => a.id === dragState.id);

        if (!movingItem || event.altKey) {
          setActiveGuides([]);
          setActiveSpacing([]);
          onMoveArtworks(
            dragState.groupOrigins.map((item) => ({
              id: item.id,
              xMm: Number((item.xMm + dxMm).toFixed(1)),
              yMm: Number((item.yMm + dyMm).toFixed(1))
            }))
          );
          return;
        }

        const otherCandidates = currentArtworks.filter(
          (a) => !dragState.groupOrigins.some((g) => g.id === a.id)
        );
        const snapResult = computeSnapAndGuides(
          { ...movingItem, xMm: rawX, yMm: rawY },
          otherCandidates,
          mediaWidthMm,
          mediaHeightMm,
          6 / pxPerMm
        );
        const snappedDx = snapResult.xMm - dragState.origXMm;
        const snappedDy = snapResult.yMm - dragState.origYMm;
        setActiveGuides(snapResult.guides);
        setActiveSpacing(snapResult.spacingBadges);
        onMoveArtworks(
          dragState.groupOrigins.map((item) => ({
            id: item.id,
            xMm: Number((item.xMm + snappedDx).toFixed(2)),
            yMm: Number((item.yMm + snappedDy).toFixed(2))
          }))
        );
        return;
      }

      if (dragState.mode === 'pan-crop') {
        const nextOffsetX = Math.max(
          -2,
          Math.min(2, (dragState.origCropOffsetX ?? 0) + dxMm / Math.max(1, dragState.origWidthMm))
        );
        const nextOffsetY = Math.max(
          -2,
          Math.min(2, (dragState.origCropOffsetY ?? 0) + dyMm / Math.max(1, dragState.origHeightMm))
        );
        const nextCrop: PlacerCropState = {
          scale: dragState.origCropScale ?? 1,
          offsetX: Number(nextOffsetX.toFixed(3)),
          offsetY: Number(nextOffsetY.toFixed(3))
        };
        const nextState = { id: dragState.id, cropState: nextCrop };
        liveCropRef.current = nextState;
        setLiveCrop(nextState);
        return;
      }

      if (dragState.mode === 'scale-crop') {
        const sx = dragState.cropSignX ?? 1;
        const sy = dragState.cropSignY ?? 1;
        const scaleDelta =
          (dxMm * sx + dyMm * sy) /
          Math.max(10, (dragState.origWidthMm + dragState.origHeightMm) * 0.5);
        const nextScale = Math.max(
          0.4,
          Math.min(5, (dragState.origCropScale ?? 1) + scaleDelta)
        );
        const nextCrop: PlacerCropState = {
          scale: Number(nextScale.toFixed(3)),
          offsetX: dragState.origCropOffsetX ?? 0,
          offsetY: dragState.origCropOffsetY ?? 0
        };
        const nextState = { id: dragState.id, cropState: nextCrop };
        liveCropRef.current = nextState;
        setLiveCrop(nextState);
        return;
      }

      const edge = dragState.resizeEdge ?? {
        left: false,
        right: true,
        top: false,
        bottom: true
      };
      const ratio = dragState.origWidthMm / Math.max(1, dragState.origHeightMm);
      let nextW = dragState.origWidthMm;
      let nextH = dragState.origHeightMm;
      let nextX = dragState.origXMm;
      let nextY = dragState.origYMm;

      if (edge.right) nextW = Math.max(8, dragState.origWidthMm + dxMm);
      if (edge.left) {
        nextW = Math.max(8, dragState.origWidthMm - dxMm);
        nextX = dragState.origXMm + (dragState.origWidthMm - nextW);
      }
      if (edge.bottom) nextH = Math.max(8, dragState.origHeightMm + dyMm);
      if (edge.top) {
        nextH = Math.max(8, dragState.origHeightMm - dyMm);
        nextY = dragState.origYMm + (dragState.origHeightMm - nextH);
      }

      if (dragState.lockAspect) {
        const hasHoriz = edge.left || edge.right;
        const hasVert = edge.top || edge.bottom;
        if (hasHoriz && !hasVert) {
          nextH = Math.max(8, nextW / ratio);
        } else if (hasVert && !hasHoriz) {
          nextW = Math.max(8, nextH * ratio);
        } else {
          const wChange = Math.abs(nextW - dragState.origWidthMm);
          const hChange = Math.abs(nextH - dragState.origHeightMm) * ratio;
          if (wChange >= hChange) {
            nextH = Math.max(8, nextW / ratio);
          } else {
            nextW = Math.max(8, nextH * ratio);
          }
        }
        if (edge.left) {
          nextX = dragState.origXMm + (dragState.origWidthMm - nextW);
        }
        if (edge.top) {
          nextY = dragState.origYMm + (dragState.origHeightMm - nextH);
        }
      }

      onUpdateArtwork(dragState.id, {
        xMm: Number(nextX.toFixed(1)),
        yMm: Number(nextY.toFixed(1)),
        widthMm: Number(nextW.toFixed(1)),
        heightMm: Number(nextH.toFixed(1))
      });
    };

    const handleUp = () => {
      if (liveCropRef.current) {
        onUpdateArtwork(liveCropRef.current.id, {
          cropState: liveCropRef.current.cropState
        });
        liveCropRef.current = null;
        setLiveCrop(null);
      }
      setDragState(null);
      setActiveGuides([]);
      setActiveSpacing([]);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    dragState,
    pxPerMm,
    onUpdateArtwork,
    onMoveArtworks,
    mediaWidthMm,
    mediaHeightMm
  ]);

  const rulerTicks = useMemo(() => {
    const stepMm = unit === 'inch' ? 12.7 : 10;
    const majorEvery = 2;

    const buildAxisTicks = (limitMm: number) => {
      const ticks: Array<{ posPx: number; label: string | null; major: boolean }> = [];
      let count = 0;
      for (let mm = 0; mm <= limitMm + 0.01; mm += stepMm) {
        const major = count % majorEvery === 0;
        const unitVal = mmToUnit(mm, unit);
        ticks.push({
          posPx: mm * pxPerMm,
          major,
          label: major
            ? unit === 'mm'
              ? String(Math.round(unitVal))
              : unitVal.toFixed(unit === 'inch' ? 1 : 0)
            : null
        });
        count += 1;
      }
      return ticks;
    };

    return {
      xTicks: buildAxisTicks(mediaWidthMm),
      yTicks: buildAxisTicks(mediaHeightMm)
    };
  }, [mediaWidthMm, mediaHeightMm, pxPerMm, unit]);

  const substrateClass = {
    'dtf-film': 'substrate-dtf-film',
    'black-garment': 'substrate-black-garment',
    'white-garment': 'substrate-white-garment',
    'uv-clear': 'substrate-uv-clear'
  }[substrate];

  return (
    <main
      className="relative flex-1 overflow-auto bg-[#c5cedb] p-6"
      onClick={() => {
        if (suppressBgClickRef.current) {
          suppressBgClickRef.current = false;
          return;
        }
        onSelectArtwork(null);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="inline-block">
        {/* Corner unit badge + Horizontal Ruler */}
        <div className="flex">
          <div className="flex h-6 w-8 shrink-0 items-center justify-center border border-slate-400 bg-[#e6ebf1] font-mono text-[10px] font-bold uppercase text-slate-700">
            {unit === 'inch' ? 'in' : unit}
          </div>
          <div
            className="relative h-6 border-y border-r border-slate-400 bg-[#f4f6f9]"
            style={{ width: pageWidthPx }}
          >
            {rulerTicks.xTicks.map((tick, idx) => (
              <div
                key={idx}
                className="absolute bottom-0 border-l border-slate-500"
                style={{
                  left: tick.posPx,
                  height: tick.major ? '12px' : '6px'
                }}
              >
                {tick.label !== null && (
                  <span className="absolute -top-3 left-0.5 font-mono text-[9px] text-slate-700">
                    {tick.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Vertical Ruler + Media Sheet */}
        <div className="flex">
          <div
            className="relative w-8 shrink-0 border-x border-b border-slate-400 bg-[#f4f6f9]"
            style={{ height: pageHeightPx }}
          >
            {rulerTicks.yTicks.map((tick, idx) => (
              <div
                key={idx}
                className="absolute right-0 border-t border-slate-500"
                style={{
                  top: tick.posPx,
                  width: tick.major ? '9px' : '5px'
                }}
              >
                {tick.label !== null && (
                  <span className="absolute right-3 top-0.5 font-mono text-[9px] leading-none text-slate-700">
                    {tick.label}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Media Platen */}
          <div
            className={`relative overflow-hidden border border-slate-500 shadow-lg ${substrateClass} ${
              isDragOver ? 'ring-4 ring-[#18579b]' : ''
            }`}
            style={{ width: pageWidthPx, height: pageHeightPx }}
          >
            {/* Printable Margin Guide */}
            {!borderless && (
              <div
                className="pointer-events-none absolute border border-dashed border-sky-400/75"
                style={{
                  top: layout.marginTopMm * pxPerMm,
                  right: layout.marginRightMm * pxPerMm,
                  bottom: layout.marginBottomMm * pxPerMm,
                  left: layout.marginLeftMm * pxPerMm
                }}
              />
            )}

            {/* Empty Platen Helper */}
            {artworks.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <div className="max-w-xs rounded-lg border border-slate-300 bg-white/95 p-5 shadow-md">
                  <Upload className="mx-auto mb-2 h-8 w-8 text-[#18579b]" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Drop Artwork onto Platen
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Drag & drop PNG, JPG, SVG, or WebP files here, or load a sample DTF graphic to test Layout, Color & White Underbase RIP tools.
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLoadSampleArtwork();
                    }}
                    className="mt-3 rounded bg-[#18579b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103e70]"
                  >
                    Load Sample Graphic
                  </button>
                </div>
              </div>
            )}

            {/* Artworks on Canvas */}
            {artworks.map((art) => {
              if (!art.visible) return null;
              const isPrimarySelected = art.id === selectedId;
              const isSelected = selectedIds.includes(art.id);
              const leftPx = art.xMm * pxPerMm;
              const topPx = art.yMm * pxPerMm;
              const wPx = art.widthMm * pxPerMm;
              const hPx = art.heightMm * pxPerMm;
              const outOfBounds =
                layout.checkPaperSize &&
                (art.xMm < 0 ||
                  art.yMm < 0 ||
                  art.xMm + art.widthMm > mediaWidthMm ||
                  art.yMm + art.heightMm > mediaHeightMm);

              return (
                  <div
                  key={art.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectArtwork(art.id, e.shiftKey);
                    if (art.isPlaceholder) {
                      onRequestFillPlaceholder(art.id);
                    }
                  }}
                  onDragOver={(e) => {
                    if (art.isPlaceholder) {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  onDrop={(e) => {
                    if (art.isPlaceholder && e.dataTransfer.files?.[0]) {
                      e.preventDefault();
                      e.stopPropagation();
                      onDropFileOnPlaceholder(art.id, e.dataTransfer.files[0]);
                    }
                  }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    suppressBgClickRef.current = false;
                    onSelectArtwork(art.id, e.shiftKey);
                    if (art.locked) {
                      if (art.cropState && !art.isPlaceholder) {
                        setDragState({
                          id: art.id,
                          mode: 'pan-crop',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origXMm: art.xMm,
                          origYMm: art.yMm,
                          origWidthMm: art.widthMm,
                          origHeightMm: art.heightMm,
                          lockAspect: art.lockAspect,
                          groupOrigins: [],
                          origCropScale: art.cropState.scale,
                          origCropOffsetX: art.cropState.offsetX,
                          origCropOffsetY: art.cropState.offsetY
                        });
                      }
                      return;
                    }

                    const activeSet = selectedIds.includes(art.id)
                      ? selectedIds
                      : [art.id];
                    const groupOrigins = artworks
                      .filter((item) => activeSet.includes(item.id) && !item.locked)
                      .map((item) => ({ id: item.id, xMm: item.xMm, yMm: item.yMm }));

                    setDragState({
                      id: art.id,
                      mode: 'move',
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origXMm: art.xMm,
                      origYMm: art.yMm,
                      origWidthMm: art.widthMm,
                      origHeightMm: art.heightMm,
                      lockAspect: art.lockAspect,
                      groupOrigins:
                        groupOrigins.length > 0
                          ? groupOrigins
                          : [{ id: art.id, xMm: art.xMm, yMm: art.yMm }]
                    });
                  }}
                  onWheel={(e) => {
                    if (!art.cropState || art.isPlaceholder || !isSelected) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const factor = e.deltaY < 0 ? 1.06 : 0.94;
                    const nextScale = Math.max(
                      0.4,
                      Math.min(5, art.cropState.scale * factor)
                    );
                    onUpdateArtwork(art.id, {
                      cropState: {
                        ...art.cropState,
                        scale: Number(nextScale.toFixed(3))
                      }
                    });
                  }}
                  style={{ left: leftPx, top: topPx, width: wPx, height: hPx }}
                  className={`group absolute touch-none select-none ${
                    isPrimarySelected ? 'z-20' : isSelected ? 'z-10' : 'z-0'
                  } ${
                    art.isPlaceholder
                      ? 'cursor-pointer border-2 border-dashed border-sky-500 bg-sky-500/10 hover:bg-sky-500/20'
                      : art.locked
                        ? art.cropState
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-not-allowed'
                        : 'cursor-move'
                  } ${
                    isSelected
                      ? outOfBounds
                        ? 'ring-2 ring-rose-500'
                        : art.groupId
                          ? 'ring-2 ring-violet-500'
                          : 'ring-2 ring-[#38bdf8]'
                      : outOfBounds
                        ? 'ring-1 ring-rose-400'
                        : 'hover:ring-1 hover:ring-sky-300'
                  }`}
                >
                  {art.isPlaceholder ? (
                    <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center p-2 text-center">
                      <div className="flex items-center gap-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        <Lock className="h-2.5 w-2.5 text-amber-400" />
                        <span>{art.placeholderLabel || 'Image Placer'}</span>
                      </div>
                      <ImagePlus className="mt-1.5 h-6 w-6 text-sky-600" />
                      <span className="mt-1 rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                        Click or Drop Photo
                      </span>
                    </div>
                  ) : (
                    <div className="h-full w-full overflow-hidden">
                      <ArtworkRipPreview
                        artwork={art}
                        imageElement={imageCache.get(art.id)}
                        color={color}
                        white={white}
                        viewMode={viewMode}
                        pxWidth={wPx}
                        pxHeight={hPx}
                        liveCropState={
                          liveCrop?.id === art.id ? liveCrop.cropState : undefined
                        }
                        isInteracting={
                          dragState?.id === art.id &&
                          (dragState.mode === 'pan-crop' ||
                            dragState.mode === 'scale-crop')
                        }
                      />
                    </div>
                  )}

                  {/* Selection Metadata Badge & Resize Handle */}
                  {isPrimarySelected && (
                    <>
                      <div className="pointer-events-none absolute -top-6 left-0 flex items-center gap-1 whitespace-nowrap rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] text-white shadow">
                        <span>
                          {formatUnitValue(art.widthMm, unit)}×
                          {formatUnitValue(art.heightMm, unit)} {unit}
                        </span>
                        <span>•</span>
                        <span>{computeEffectiveDpi(art)} DPI</span>
                        {art.mirrorX && (
                          <span className="rounded bg-sky-600 px-1 text-[9px]">
                            MIRROR
                          </span>
                        )}
                        {art.groupId && (
                          <span className="rounded bg-violet-600 px-1 text-[9px]">
                            GROUP
                          </span>
                        )}
                        {art.locked && (
                          <span className="rounded bg-amber-600 px-1 text-[9px]">
                            LOCKED
                          </span>
                        )}
                        {outOfBounds && (
                          <span className="rounded bg-rose-600 px-1 text-[9px]">
                            OUT OF BOUNDS
                          </span>
                        )}
                      </div>

                      {art.locked && art.cropState && !art.isPlaceholder && (
                        <>
                          <div
                            onPointerDown={(e) => e.stopPropagation()}
                            className="absolute -bottom-7 left-0 z-30 flex items-center gap-1 whitespace-nowrap rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] text-white shadow"
                          >
                            <span className="text-sky-300">
                              Img {Math.round(art.cropState.scale * 100)}%
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateArtwork(art.id, {
                                  cropState: {
                                    ...art.cropState!,
                                    scale: Number(
                                      Math.max(0.4, art.cropState!.scale - 0.1).toFixed(2)
                                    )
                                  }
                                })
                              }
                              className="rounded bg-slate-700 px-1 hover:bg-slate-600"
                              title="Zoom out image inside placer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateArtwork(art.id, {
                                  cropState: {
                                    ...art.cropState!,
                                    scale: Number(
                                      Math.min(5, art.cropState!.scale + 0.1).toFixed(2)
                                    )
                                  }
                                })
                              }
                              className="rounded bg-slate-700 px-1 hover:bg-slate-600"
                              title="Zoom in image inside placer"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateArtwork(art.id, {
                                  cropState: { scale: 1, offsetX: 0, offsetY: 0 }
                                })
                              }
                              className="rounded bg-slate-700 px-1 hover:bg-slate-600"
                              title="Reset image fit inside placer"
                            >
                              Reset
                            </button>
                          </div>
                          {(
                            [
                              {
                                key: 'n',
                                pos: '-top-1 left-2 right-2 h-2 cursor-ns-resize',
                                signX: 0,
                                signY: -1
                              },
                              {
                                key: 's',
                                pos: '-bottom-1 left-2 right-2 h-2 cursor-ns-resize',
                                signX: 0,
                                signY: 1
                              },
                              {
                                key: 'w',
                                pos: '-left-1 top-2 bottom-2 w-2 cursor-ew-resize',
                                signX: -1,
                                signY: 0
                              },
                              {
                                key: 'e',
                                pos: '-right-1 top-2 bottom-2 w-2 cursor-ew-resize',
                                signX: 1,
                                signY: 0
                              }
                            ] as const
                          ).map((edge) => (
                            <div
                              key={edge.key}
                              title="Drag border line to resize image inside placer"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                suppressBgClickRef.current = false;
                                setDragState({
                                  id: art.id,
                                  mode: 'scale-crop',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origXMm: art.xMm,
                                  origYMm: art.yMm,
                                  origWidthMm: art.widthMm,
                                  origHeightMm: art.heightMm,
                                  lockAspect: art.lockAspect,
                                  groupOrigins: [],
                                  origCropScale: art.cropState?.scale ?? 1,
                                  origCropOffsetX: art.cropState?.offsetX ?? 0,
                                  origCropOffsetY: art.cropState?.offsetY ?? 0,
                                  cropSignX: edge.signX,
                                  cropSignY: edge.signY
                                });
                              }}
                              className={`absolute ${edge.pos} z-20`}
                            />
                          ))}
                          {(
                            [
                              {
                                key: 'nw',
                                pos: '-top-1.5 -left-1.5 cursor-nwse-resize',
                                signX: -1 as const,
                                signY: -1 as const
                              },
                              {
                                key: 'ne',
                                pos: '-top-1.5 -right-1.5 cursor-nesw-resize',
                                signX: 1 as const,
                                signY: -1 as const
                              },
                              {
                                key: 'sw',
                                pos: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                                signX: -1 as const,
                                signY: 1 as const
                              },
                              {
                                key: 'se',
                                pos: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                                signX: 1 as const,
                                signY: 1 as const
                              }
                            ] as const
                          ).map((corner) => (
                            <div
                              key={corner.key}
                              title="Drag corner to resize image inside placer (or scroll wheel)"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                suppressBgClickRef.current = false;
                                setDragState({
                                  id: art.id,
                                  mode: 'scale-crop',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origXMm: art.xMm,
                                  origYMm: art.yMm,
                                  origWidthMm: art.widthMm,
                                  origHeightMm: art.heightMm,
                                  lockAspect: art.lockAspect,
                                  groupOrigins: [],
                                  origCropScale: art.cropState?.scale ?? 1,
                                  origCropOffsetX: art.cropState?.offsetX ?? 0,
                                  origCropOffsetY: art.cropState?.offsetY ?? 0,
                                  cropSignX: corner.signX,
                                  cropSignY: corner.signY
                                });
                              }}
                              className={`absolute ${corner.pos} z-30 h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-500 shadow`}
                            />
                          ))}
                        </>
                      )}

                      {!art.locked && (
                        <>
                          {(
                            [
                              {
                                key: 'n',
                                pos: '-top-1 left-2 right-2 h-2 cursor-ns-resize',
                                edge: { left: false, right: false, top: true, bottom: false }
                              },
                              {
                                key: 's',
                                pos: '-bottom-1 left-2 right-2 h-2 cursor-ns-resize',
                                edge: { left: false, right: false, top: false, bottom: true }
                              },
                              {
                                key: 'w',
                                pos: '-left-1 top-2 bottom-2 w-2 cursor-ew-resize',
                                edge: { left: true, right: false, top: false, bottom: false }
                              },
                              {
                                key: 'e',
                                pos: '-right-1 top-2 bottom-2 w-2 cursor-ew-resize',
                                edge: { left: false, right: true, top: false, bottom: false }
                              }
                            ] as const
                          ).map((item) => (
                            <div
                              key={item.key}
                              title="Drag border line to resize"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                suppressBgClickRef.current = false;
                                setDragState({
                                  id: art.id,
                                  mode: 'resize',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origXMm: art.xMm,
                                  origYMm: art.yMm,
                                  origWidthMm: art.widthMm,
                                  origHeightMm: art.heightMm,
                                  lockAspect: art.lockAspect,
                                  groupOrigins: [],
                                  resizeEdge: item.edge
                                });
                              }}
                              className={`absolute ${item.pos} z-20`}
                            />
                          ))}
                          {(
                            [
                              {
                                key: 'nw',
                                pos: '-top-1.5 -left-1.5 cursor-nwse-resize',
                                edge: { left: true, right: false, top: true, bottom: false }
                              },
                              {
                                key: 'ne',
                                pos: '-top-1.5 -right-1.5 cursor-nesw-resize',
                                edge: { left: false, right: true, top: true, bottom: false }
                              },
                              {
                                key: 'sw',
                                pos: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                                edge: { left: true, right: false, top: false, bottom: true }
                              },
                              {
                                key: 'se',
                                pos: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                                edge: { left: false, right: true, top: false, bottom: true }
                              }
                            ] as const
                          ).map((item) => (
                            <div
                              key={item.key}
                              title="Drag corner to resize"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                suppressBgClickRef.current = false;
                                setDragState({
                                  id: art.id,
                                  mode: 'resize',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origXMm: art.xMm,
                                  origYMm: art.yMm,
                                  origWidthMm: art.widthMm,
                                  origHeightMm: art.heightMm,
                                  lockAspect: art.lockAspect,
                                  groupOrigins: [],
                                  resizeEdge: item.edge
                                });
                              }}
                              className={`absolute ${item.pos} z-30 h-3.5 w-3.5 rounded-sm border border-white bg-[#18579b] shadow`}
                            />
                          ))}
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* Canva-style Magnetic Alignment Guides */}
            {activeGuides.map((guide, idx) =>
              guide.axis === 'x' ? (
                <div
                  key={`g-x-${idx}`}
                  className="pointer-events-none absolute border-l border-dashed border-pink-500"
                  style={{
                    left: guide.posMm * pxPerMm,
                    top: guide.startMm * pxPerMm,
                    height: Math.max(1, (guide.endMm - guide.startMm) * pxPerMm)
                  }}
                />
              ) : (
                <div
                  key={`g-y-${idx}`}
                  className="pointer-events-none absolute border-t border-dashed border-pink-500"
                  style={{
                    top: guide.posMm * pxPerMm,
                    left: guide.startMm * pxPerMm,
                    width: Math.max(1, (guide.endMm - guide.startMm) * pxPerMm)
                  }}
                />
              )
            )}

            {/* Canva-style Spacing / Margin Badges */}
            {activeSpacing.map((badge, idx) => {
              const cssPx = Math.round(badge.gapMm * 3.7795275591);
              const label = `${formatUnitValue(badge.gapMm, unit)} ${unit} • ${cssPx}px`;
              if (badge.axis === 'x') {
                const leftPx = badge.fromMm * pxPerMm;
                const widthPx = Math.max(1, (badge.toMm - badge.fromMm) * pxPerMm);
                const topPx = badge.crossPosMm * pxPerMm;
                return (
                  <div
                    key={`sp-x-${idx}`}
                    className="pointer-events-none absolute flex items-center justify-center"
                    style={{ left: leftPx, top: topPx - 1, width: widthPx, height: 2 }}
                  >
                    <div className="h-[1.5px] w-full bg-pink-500" />
                    <span className="absolute -top-5 whitespace-nowrap rounded bg-pink-600 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white shadow">
                      {label}
                    </span>
                  </div>
                );
              }
              const topPx = badge.fromMm * pxPerMm;
              const heightPx = Math.max(1, (badge.toMm - badge.fromMm) * pxPerMm);
              const leftPx = badge.crossPosMm * pxPerMm;
              return (
                <div
                  key={`sp-y-${idx}`}
                  className="pointer-events-none absolute flex items-center justify-center"
                  style={{ left: leftPx - 1, top: topPx, width: 2, height: heightPx }}
                >
                  <div className="h-full w-[1.5px] bg-pink-500" />
                  <span className="absolute left-2 whitespace-nowrap rounded bg-pink-600 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white shadow">
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
