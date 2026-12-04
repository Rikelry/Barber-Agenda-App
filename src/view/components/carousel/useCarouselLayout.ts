import { useCallback, useMemo, useState } from "react";
import type { LayoutChangeEvent } from "react-native";

import type { CarouselLayout } from "@/view/components/carousel/carouselTypes";
import {
  getItemWidth,
  getMultiBrowseSnapOffsets,
  getSidePadding,
  getSnapOffsets,
} from "@/view/components/carousel/carouselUtils";

type UseCarouselLayoutOptions = {
  itemCount: number;
  layout: CarouselLayout;
  gap: number;
  contentPaddingHorizontal: number;
};

export function useCarouselLayout({
  itemCount,
  layout,
  gap,
  contentPaddingHorizontal,
}: UseCarouselLayoutOptions) {
  const [containerWidth, setContainerWidth] = useState(0);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setContainerWidth((current) => (current === width ? current : width));
  }, []);

  const itemWidths = useMemo(() => {
    if (containerWidth <= 0) return [];
    return Array.from({ length: itemCount }, (_, index) => getItemWidth(layout, containerWidth, index));
  }, [containerWidth, itemCount, layout]);

  const collapsedWidth = layout === "multi-browse" && itemWidths.length > 1 ? itemWidths[1] : 0;
  const expandedWidth = layout === "multi-browse" && itemWidths.length > 0 ? itemWidths[0] : 0;

  const snapOffsets = useMemo(() => {
    if (layout === "multi-browse") {
      return getMultiBrowseSnapOffsets(itemCount, containerWidth, gap);
    }
    return getSnapOffsets(itemWidths, gap);
  }, [layout, itemCount, containerWidth, itemWidths, gap]);

  const sidePadding = useMemo(
    () => getSidePadding(layout, containerWidth, itemWidths, contentPaddingHorizontal),
    [layout, containerWidth, itemWidths, contentPaddingHorizontal],
  );

  const rightPadding = useMemo(() => {
    if (containerWidth <= 0 || itemWidths.length === 0) return 0;

    if (layout === "multi-browse") {
      return Math.max(sidePadding, containerWidth - sidePadding - expandedWidth);
    }

    const lastItemWidth = itemWidths[itemWidths.length - 1];
    return Math.max(sidePadding, containerWidth - sidePadding - lastItemWidth);
  }, [containerWidth, itemWidths, layout, expandedWidth, sidePadding]);

  return {
    containerWidth,
    handleLayout,
    itemWidths,
    collapsedWidth,
    expandedWidth,
    snapOffsets,
    sidePadding,
    rightPadding,
  };
}
