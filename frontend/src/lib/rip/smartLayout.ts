import type { ArtworkItem } from './types';

export interface StepRepeatChain {
  anchorId: string;
  cloneId: string;
  anchorXMm: number;
  anchorYMm: number;
  lockedDeltaXMm: number | null;
  lockedDeltaYMm: number | null;
}

export interface SnapGuideLine {
  axis: 'x' | 'y';
  posMm: number;
  startMm: number;
  endMm: number;
  kind: 'align' | 'center';
}

export interface SpacingBadge {
  axis: 'x' | 'y';
  fromMm: number;
  toMm: number;
  crossPosMm: number;
  gapMm: number;
}

export interface SnapResult {
  xMm: number;
  yMm: number;
  guides: SnapGuideLine[];
  spacingBadges: SpacingBadge[];
}

export function createStepRepeatChain(
  anchor: ArtworkItem,
  clone: ArtworkItem,
  lockedDelta: { deltaXMm: number; deltaYMm: number } | null = null
): StepRepeatChain {
  return {
    anchorId: anchor.id,
    cloneId: clone.id,
    anchorXMm: anchor.xMm,
    anchorYMm: anchor.yMm,
    lockedDeltaXMm: lockedDelta ? lockedDelta.deltaXMm : null,
    lockedDeltaYMm: lockedDelta ? lockedDelta.deltaYMm : null
  };
}

export function computeNextStepRepeatPosition(
  current: ArtworkItem,
  chain: StepRepeatChain
): { xMm: number; yMm: number; deltaXMm: number; deltaYMm: number } {
  const deltaXMm =
    chain.lockedDeltaXMm !== null
      ? chain.lockedDeltaXMm
      : Number((current.xMm - chain.anchorXMm).toFixed(2));
  const deltaYMm =
    chain.lockedDeltaYMm !== null
      ? chain.lockedDeltaYMm
      : Number((current.yMm - chain.anchorYMm).toFixed(2));

  return {
    xMm: Number((current.xMm + deltaXMm).toFixed(2)),
    yMm: Number((current.yMm + deltaYMm).toFixed(2)),
    deltaXMm,
    deltaYMm
  };
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.min(aEnd, bEnd) - Math.max(aStart, bStart) > 1;
}

/**
 * Compute Canva-style magnetic edge/center alignment guides and nearest neighbor gap badges.
 */
export function computeSnapAndGuides(
  moving: ArtworkItem,
  others: ArtworkItem[],
  mediaWidthMm: number,
  mediaHeightMm: number,
  snapThresholdMm = 2.0
): SnapResult {
  let snappedX = moving.xMm;
  let snappedY = moving.yMm;
  let bestDx = snapThresholdMm + 0.001;
  let bestDy = snapThresholdMm + 0.001;

  const xTargets: Array<{ targetPos: number; movingOffset: number; refStart: number; refEnd: number; kind: 'align' | 'center' }> = [
    {
      targetPos: mediaWidthMm / 2,
      movingOffset: moving.widthMm / 2,
      refStart: 0,
      refEnd: mediaHeightMm,
      kind: 'center'
    }
  ];

  const yTargets: Array<{ targetPos: number; movingOffset: number; refStart: number; refEnd: number; kind: 'align' | 'center' }> = [
    {
      targetPos: mediaHeightMm / 2,
      movingOffset: moving.heightMm / 2,
      refStart: 0,
      refEnd: mediaWidthMm,
      kind: 'center'
    }
  ];

  for (const other of others) {
    if (!other.visible || other.id === moving.id) continue;

    // X alignment targets: left, center, right
    for (const targetPos of [
      other.xMm,
      other.xMm + other.widthMm / 2,
      other.xMm + other.widthMm
    ]) {
      for (const movingOffset of [0, moving.widthMm / 2, moving.widthMm]) {
        xTargets.push({
          targetPos,
          movingOffset,
          refStart: other.yMm,
          refEnd: other.yMm + other.heightMm,
          kind: 'align'
        });
      }
    }

    // Y alignment targets: top, middle, bottom
    for (const targetPos of [
      other.yMm,
      other.yMm + other.heightMm / 2,
      other.yMm + other.heightMm
    ]) {
      for (const movingOffset of [0, moving.heightMm / 2, moving.heightMm]) {
        yTargets.push({
          targetPos,
          movingOffset,
          refStart: other.xMm,
          refEnd: other.xMm + other.widthMm,
          kind: 'align'
        });
      }
    }
  }

  let matchedX: (typeof xTargets)[number] | null = null;
  for (const cand of xTargets) {
    const candidateX = cand.targetPos - cand.movingOffset;
    const dist = Math.abs(moving.xMm - candidateX);
    if (dist < bestDx) {
      bestDx = dist;
      snappedX = Number(candidateX.toFixed(2));
      matchedX = cand;
    }
  }

  let matchedY: (typeof yTargets)[number] | null = null;
  for (const cand of yTargets) {
    const candidateY = cand.targetPos - cand.movingOffset;
    const dist = Math.abs(moving.yMm - candidateY);
    if (dist < bestDy) {
      bestDy = dist;
      snappedY = Number(candidateY.toFixed(2));
      matchedY = cand;
    }
  }

  const guides: SnapGuideLine[] = [];
  if (matchedX) {
    guides.push({
      axis: 'x',
      posMm: matchedX.targetPos,
      startMm: Math.min(snappedY, matchedX.refStart),
      endMm: Math.max(snappedY + moving.heightMm, matchedX.refEnd),
      kind: matchedX.kind
    });
  }
  if (matchedY) {
    guides.push({
      axis: 'y',
      posMm: matchedY.targetPos,
      startMm: Math.min(snappedX, matchedY.refStart),
      endMm: Math.max(snappedX + moving.widthMm, matchedY.refEnd),
      kind: matchedY.kind
    });
  }

  // Nearest horizontal and vertical gap badges against overlapping neighbors
  const spacingBadges: SpacingBadge[] = [];
  let nearestHGap: SpacingBadge | null = null;
  let nearestVGap: SpacingBadge | null = null;

  for (const other of others) {
    if (!other.visible || other.id === moving.id) continue;

    if (
      rangesOverlap(
        snappedY,
        snappedY + moving.heightMm,
        other.yMm,
        other.yMm + other.heightMm
      )
    ) {
      const rightOfOtherGap = snappedX - (other.xMm + other.widthMm);
      const leftOfOtherGap = other.xMm - (snappedX + moving.widthMm);

      if (rightOfOtherGap >= 0) {
        if (!nearestHGap || rightOfOtherGap < nearestHGap.gapMm) {
          nearestHGap = {
            axis: 'x',
            fromMm: other.xMm + other.widthMm,
            toMm: snappedX,
            crossPosMm:
              (Math.max(snappedY, other.yMm) +
                Math.min(snappedY + moving.heightMm, other.yMm + other.heightMm)) /
              2,
            gapMm: Number(rightOfOtherGap.toFixed(2))
          };
        }
      } else if (leftOfOtherGap >= 0) {
        if (!nearestHGap || leftOfOtherGap < nearestHGap.gapMm) {
          nearestHGap = {
            axis: 'x',
            fromMm: snappedX + moving.widthMm,
            toMm: other.xMm,
            crossPosMm:
              (Math.max(snappedY, other.yMm) +
                Math.min(snappedY + moving.heightMm, other.yMm + other.heightMm)) /
              2,
            gapMm: Number(leftOfOtherGap.toFixed(2))
          };
        }
      }
    }

    if (
      rangesOverlap(
        snappedX,
        snappedX + moving.widthMm,
        other.xMm,
        other.xMm + other.widthMm
      )
    ) {
      const belowOtherGap = snappedY - (other.yMm + other.heightMm);
      const aboveOtherGap = other.yMm - (snappedY + moving.heightMm);

      if (belowOtherGap >= 0) {
        if (!nearestVGap || belowOtherGap < nearestVGap.gapMm) {
          nearestVGap = {
            axis: 'y',
            fromMm: other.yMm + other.heightMm,
            toMm: snappedY,
            crossPosMm:
              (Math.max(snappedX, other.xMm) +
                Math.min(snappedX + moving.widthMm, other.xMm + other.widthMm)) /
              2,
            gapMm: Number(belowOtherGap.toFixed(2))
          };
        }
      } else if (aboveOtherGap >= 0) {
        if (!nearestVGap || aboveOtherGap < nearestVGap.gapMm) {
          nearestVGap = {
            axis: 'y',
            fromMm: snappedY + moving.heightMm,
            toMm: other.yMm,
            crossPosMm:
              (Math.max(snappedX, other.xMm) +
                Math.min(snappedX + moving.widthMm, other.xMm + other.widthMm)) /
              2,
            gapMm: Number(aboveOtherGap.toFixed(2))
          };
        }
      }
    }
  }

  if (nearestHGap) spacingBadges.push(nearestHGap);
  if (nearestVGap) spacingBadges.push(nearestVGap);

  return {
    xMm: snappedX,
    yMm: snappedY,
    guides,
    spacingBadges
  };
}

/**
 * Expand a selection list so any item belonging to a group includes all its group siblings.
 */
export function expandSelectionWithGroups(
  selectedIds: string[],
  artworks: ArtworkItem[]
): string[] {
  const selectedSet = new Set(selectedIds);
  const activeGroupIds = new Set<string>();

  for (const art of artworks) {
    if (selectedSet.has(art.id) && art.groupId) {
      activeGroupIds.add(art.groupId);
    }
  }

  if (activeGroupIds.size === 0) {
    return Array.from(selectedSet);
  }

  for (const art of artworks) {
    if (art.groupId && activeGroupIds.has(art.groupId)) {
      selectedSet.add(art.id);
    }
  }

  return Array.from(selectedSet);
}

/**
 * Reorder selected artworks in the layer stack (`front`, `back`, `forward`, `backward`).
 */
export function reorderArtworksLayer(
  artworks: ArtworkItem[],
  selectedIds: string[],
  direction: 'front' | 'back' | 'forward' | 'backward'
): ArtworkItem[] {
  const selectedSet = new Set(selectedIds);
  if (selectedSet.size === 0) return artworks;

  if (direction === 'front') {
    const unselected = artworks.filter((a) => !selectedSet.has(a.id));
    const selected = artworks.filter((a) => selectedSet.has(a.id));
    return [...unselected, ...selected];
  }

  if (direction === 'back') {
    const selected = artworks.filter((a) => selectedSet.has(a.id));
    const unselected = artworks.filter((a) => !selectedSet.has(a.id));
    return [...selected, ...unselected];
  }

  const next = [...artworks];
  if (direction === 'forward') {
    for (let i = next.length - 2; i >= 0; i -= 1) {
      if (selectedSet.has(next[i].id) && !selectedSet.has(next[i + 1].id)) {
        const temp = next[i];
        next[i] = next[i + 1];
        next[i + 1] = temp;
      }
    }
  } else {
    for (let i = 1; i < next.length; i += 1) {
      if (selectedSet.has(next[i].id) && !selectedSet.has(next[i - 1].id)) {
        const temp = next[i];
        next[i] = next[i - 1];
        next[i - 1] = temp;
      }
    }
  }
  return next;
}
