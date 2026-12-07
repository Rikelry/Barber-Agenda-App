import type { ReactNode } from "react";

export const CAROUSEL_LAYOUTS = ["multi-browse", "uncontained", "hero", "full-screen"] as const;

export type CarouselLayout = (typeof CAROUSEL_LAYOUTS)[number];

export type CarouselRenderInfo = {
  readonly index: number;
  readonly isActive: boolean;
};

export type CarouselProps<T> = {
  readonly data: readonly T[];
  readonly layout?: CarouselLayout;
  readonly renderItem: (item: T, info: CarouselRenderInfo) => ReactNode;
  readonly keyExtractor: (item: T, index: number) => string;
  readonly onItemPress?: (item: T, index: number) => void;
  readonly getItemAccessibilityLabel?: (item: T, index: number) => string;
  readonly getItemAccessibilityHint?: (item: T, index: number) => string;
  readonly onIndexChange?: (index: number) => void;
  readonly initialIndex?: number;
  readonly gap?: number;
  readonly height?: number;
  readonly contentPaddingHorizontal?: number;
  readonly showIndicators?: boolean;
  readonly showControls?: boolean;
  readonly loop?: boolean;
};
