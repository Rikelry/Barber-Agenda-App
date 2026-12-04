import type { CarouselLayout } from "@/view/components/carousel/carouselTypes";

export function clampIndex(index: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  return Math.max(0, Math.min(index, itemCount - 1));
}

export function getNextIndex(currentIndex: number, itemCount: number, loop: boolean): number {
  if (itemCount <= 0) return 0;
  const safeIndex = clampIndex(currentIndex, itemCount);
  if (safeIndex >= itemCount - 1) return loop ? 0 : safeIndex;
  return safeIndex + 1;
}

export function getPreviousIndex(currentIndex: number, itemCount: number, loop: boolean): number {
  if (itemCount <= 0) return 0;
  const safeIndex = clampIndex(currentIndex, itemCount);
  if (safeIndex <= 0) return loop ? itemCount - 1 : 0;
  return safeIndex - 1;
}

export function getItemWidth(layout: CarouselLayout, containerWidth: number, index: number): number {
  switch (layout) {
    case "multi-browse":
      return index % 2 === 0 ? containerWidth * 0.62 : containerWidth * 0.28;

    case "uncontained":
      return containerWidth * 0.85;

    case "hero":
      return containerWidth * 0.9;

    case "full-screen":
      return containerWidth;
  }
}

export function getSnapOffsets(itemWidths: readonly number[], gap: number): number[] {
  const offsets: number[] = [];
  let currentOffset = 0;

  for (const width of itemWidths) {
    offsets.push(currentOffset);
    currentOffset += width + gap;
  }

  return offsets;
}

export function getMultiBrowseSnapOffsets(itemCount: number, containerWidth: number, gap: number): number[] {
  if (itemCount <= 0 || containerWidth <= 0) return [];

  const collapsedWidth = getItemWidth("multi-browse", containerWidth, 1);
  const stride = collapsedWidth + gap;

  return Array.from({ length: itemCount }, (_, index) => index * stride);
}

export function getClosestIndex(offset: number, snapOffsets: readonly number[]): number {
  if (snapOffsets.length === 0) return 0;

  let closestIndex = 0;
  let smallestDistance = Math.abs(offset - snapOffsets[0]);

  for (let index = 1; index < snapOffsets.length; index++) {
    const distance = Math.abs(offset - snapOffsets[index]);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      closestIndex = index;
    }
  }

  return closestIndex;
}

export function getSidePadding(
  layout: CarouselLayout,
  containerWidth: number,
  itemWidths: readonly number[],
  contentPaddingHorizontal: number = 0,
): number {
  if (containerWidth <= 0 || itemWidths.length === 0) return 0;

  switch (layout) {
    case "multi-browse":
      return contentPaddingHorizontal;

    case "uncontained":
    case "hero":
      return (containerWidth - itemWidths[0]) / 2;

    case "full-screen":
      return 0;
  }
}
