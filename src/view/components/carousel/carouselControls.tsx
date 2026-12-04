import { useState } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes, getHitSlop, withAlpha } from "@/view/theme";

type CarouselControlsProps = {
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

export const CarouselControls = ({
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
}: CarouselControlsProps) => {
  const { theme } = useDesignSystem();
  const [focusedButton, setFocusedButton] = useState<"prev" | "next" | null>(null);
  const size = componentSizes.carousel.controlButton;
  const hitSlop = getHitSlop(size, size);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.sm,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Item anterior"
        accessibilityState={{ disabled: !canGoPrevious }}
        disabled={!canGoPrevious}
        hitSlop={hitSlop}
        android_ripple={{ color: withAlpha(theme.colors.primary, theme.state.pressed), borderless: true }}
        onFocus={() => setFocusedButton("prev")}
        onBlur={() => setFocusedButton(null)}
        onPress={onPrevious}
        style={({ pressed }) => ({
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: theme.shapes.full,
          backgroundColor: theme.colors.surfaceContainerHigh,
          opacity: !canGoPrevious ? theme.state.disabledContent : pressed ? 1 - theme.state.pressed : 1,
          borderWidth: focusedButton === "prev" ? 2 : 0,
          borderColor: focusedButton === "prev" ? theme.colors.primary : "transparent",
        })}
      >
        <Icon name="chevronLeft" size={theme.spacing.xl} color={theme.colors.onSurface} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Próximo item"
        accessibilityState={{ disabled: !canGoNext }}
        disabled={!canGoNext}
        hitSlop={hitSlop}
        android_ripple={{ color: withAlpha(theme.colors.primary, theme.state.pressed), borderless: true }}
        onFocus={() => setFocusedButton("next")}
        onBlur={() => setFocusedButton(null)}
        onPress={onNext}
        style={({ pressed }) => ({
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: theme.shapes.full,
          backgroundColor: theme.colors.surfaceContainerHigh,
          opacity: !canGoNext ? theme.state.disabledContent : pressed ? 1 - theme.state.pressed : 1,
          borderWidth: focusedButton === "next" ? 2 : 0,
          borderColor: focusedButton === "next" ? theme.colors.primary : "transparent",
        })}
      >
        <Icon name="chevronRight" size={theme.spacing.xl} color={theme.colors.onSurface} />
      </Pressable>
    </View>
  );
};
