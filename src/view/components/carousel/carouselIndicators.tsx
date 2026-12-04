import { useState } from "react";
import { Pressable, View } from "react-native";

import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes, getHitSlop } from "@/view/theme";

type CarouselIndicatorsProps = {
  count: number;
  activeIndex: number;
  onPress: (index: number) => void;
};

export const CarouselIndicators = ({ count, activeIndex, onPress }: CarouselIndicatorsProps) => {
  const { theme } = useDesignSystem();
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  if (count <= 1) return null;

  const { indicatorSize, indicatorActiveWidth, indicatorInactiveOpacity } = componentSizes.carousel;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: theme.spacing.xs,
      }}
    >
      {Array.from({ length: count }, (_, index) => {
        const active = index === activeIndex;
        const width = active ? indicatorActiveWidth : indicatorSize;
        const focused = focusedIndex === index;

        return (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityLabel={`Ir para o item ${index + 1}`}
            accessibilityState={{ selected: active }}
            hitSlop={getHitSlop(width, indicatorSize)}
            onFocus={() => setFocusedIndex(index)}
            onBlur={() => setFocusedIndex(null)}
            onPress={() => onPress(index)}
            style={({ pressed }) => ({
              width,
              height: indicatorSize,
              borderRadius: theme.shapes.full,
              backgroundColor: active ? theme.colors.primary : theme.colors.outline,
              opacity: pressed ? 1 - theme.state.pressed : active ? 1 : indicatorInactiveOpacity,
              borderWidth: focused ? 2 : 0,
              borderColor: focused ? theme.colors.primary : "transparent",
            })}
          />
        );
      })}
    </View>
  );
};
