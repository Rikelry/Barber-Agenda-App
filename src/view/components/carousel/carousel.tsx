import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { useAnimatedScrollHandler, useReducedMotion, useSharedValue } from "react-native-reanimated";

import { CarouselControls } from "@/view/components/carousel/carouselControls";
import { CarouselIndicators } from "@/view/components/carousel/carouselIndicators";
import { CarouselItem } from "@/view/components/carousel/carouselItem";
import type { CarouselProps } from "@/view/components/carousel/carouselTypes";
import {
  clampIndex,
  getClosestIndex,
  getNextIndex,
  getPreviousIndex,
} from "@/view/components/carousel/carouselUtils";
import { useCarouselLayout } from "@/view/components/carousel/useCarouselLayout";
import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes } from "@/view/theme";

export const Carousel = <T,>({
  data,
  layout = "multi-browse",
  renderItem,
  keyExtractor,
  onItemPress,
  getItemAccessibilityLabel,
  getItemAccessibilityHint,
  onIndexChange,
  initialIndex = 0,
  gap,
  height = componentSizes.carousel.defaultHeight,
  contentPaddingHorizontal,
  showIndicators = true,
  showControls = false,
  loop = false,
}: CarouselProps<T>) => {
  const { theme } = useDesignSystem();
  const reducedMotion = useReducedMotion();
  const resolvedGap = gap ?? theme.spacing.md;
  const resolvedSidePadding = contentPaddingHorizontal ?? theme.spacing.none;

  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollX = useSharedValue(0);

  const [activeIndex, setActiveIndex] = useState(() => clampIndex(initialIndex, data.length));
  const safeActiveIndex = clampIndex(activeIndex, data.length);
  const activeIndexRef = useRef(safeActiveIndex);

  useEffect(() => {
    activeIndexRef.current = safeActiveIndex;
  }, [safeActiveIndex]);

  const {
    containerWidth,
    handleLayout,
    itemWidths,
    collapsedWidth,
    expandedWidth,
    snapOffsets,
    sidePadding,
    rightPadding,
  } = useCarouselLayout({
    itemCount: data.length,
    layout,
    gap: resolvedGap,
    contentPaddingHorizontal: resolvedSidePadding,
  });

  const updateIndex = useCallback(
    (index: number): number => {
      const nextIndex = clampIndex(index, data.length);
      if (nextIndex === activeIndexRef.current) return nextIndex;
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      onIndexChange?.(nextIndex);
      return nextIndex;
    },
    [data.length, onIndexChange],
  );

  const scrollToOffset = useCallback(
    (index: number, animated = true) => {
      if (data.length === 0 || snapOffsets.length === 0) return;
      scrollRef.current?.scrollTo({
        x: snapOffsets[index] ?? 0,
        y: 0,
        animated: animated && !reducedMotion,
      });
    },
    [data.length, snapOffsets, reducedMotion],
  );

  const scrollToIndex = useCallback(
    (index: number, animated = true) => {
      if (data.length === 0 || snapOffsets.length === 0) return;
      const nextIndex = updateIndex(index);
      scrollToOffset(nextIndex, animated);
    },
    [data.length, snapOffsets.length, updateIndex, scrollToOffset],
  );

  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offset = event.nativeEvent.contentOffset.x;
      const index = getClosestIndex(offset, snapOffsets);
      updateIndex(index);
    },
    [snapOffsets, updateIndex],
  );

  const handlePrevious = useCallback(() => {
    if (data.length === 0) return;
    const previousIndex = getPreviousIndex(activeIndexRef.current, data.length, loop);
    const nextIndex = updateIndex(previousIndex);
    scrollToOffset(nextIndex);
  }, [data.length, loop, updateIndex, scrollToOffset]);

  const handleNext = useCallback(() => {
    if (data.length === 0) return;
    const nextIndex = getNextIndex(activeIndexRef.current, data.length, loop);
    const updated = updateIndex(nextIndex);
    scrollToOffset(updated);
  }, [data.length, loop, updateIndex, scrollToOffset]);

  const animatedScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  // Mantém o alinhamento no primeiro layout ou quando a largura da tela muda, sem interromper
  // animações disparadas pelo usuário ao arrastar ou tocar nos controles.
  useEffect(() => {
    if (containerWidth <= 0 || snapOffsets.length === 0) return;
    scrollToOffset(activeIndexRef.current, false);
  }, [containerWidth, snapOffsets, scrollToOffset]);

  if (data.length === 0) return null;

  return (
    <View style={{ width: "100%" }} onLayout={handleLayout}>
      {containerWidth > 0 ? (
        <>
          <Animated.ScrollView
            ref={scrollRef}
            horizontal
            style={{ width: "100%", height }}
            contentContainerStyle={{
              alignItems: "center",
              paddingLeft: sidePadding,
              paddingRight: rightPadding,
            }}
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToOffsets={snapOffsets}
            snapToStart
            snapToEnd={false}
            onScroll={animatedScrollHandler}
            onMomentumScrollEnd={handleScrollEnd}
            onScrollEndDrag={handleScrollEnd}
            scrollEventThrottle={16}
          >
            {data.map((item, index) => (
              <CarouselItem
                key={keyExtractor(item, index)}
                index={index}
                itemCount={data.length}
                width={itemWidths[index]}
                height={height}
                gap={resolvedGap}
                layout={layout}
                expandedWidth={expandedWidth}
                collapsedWidth={collapsedWidth}
                scrollX={scrollX}
                accessibilityLabel={getItemAccessibilityLabel?.(item, index)}
                accessibilityHint={getItemAccessibilityHint?.(item, index)}
                onPress={onItemPress ? () => onItemPress(item, index) : undefined}
              >
                {renderItem(item, {
                  index,
                  isActive: index === safeActiveIndex,
                })}
              </CarouselItem>
            ))}
          </Animated.ScrollView>

          {showIndicators || showControls ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: theme.spacing.md,
                paddingHorizontal: resolvedSidePadding || theme.spacing.sm,
              }}
            >
              {showIndicators ? (
                <CarouselIndicators
                  count={data.length}
                  activeIndex={safeActiveIndex}
                  onPress={scrollToIndex}
                />
              ) : (
                <View />
              )}

              {showControls ? (
                <CarouselControls
                  canGoPrevious={loop || safeActiveIndex > 0}
                  canGoNext={loop || safeActiveIndex < data.length - 1}
                  onPrevious={handlePrevious}
                  onNext={handleNext}
                />
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
};
