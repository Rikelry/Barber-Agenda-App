import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";

import type { CarouselLayout } from "@/view/components/carousel/carouselTypes";
import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes, withAlpha } from "@/view/theme";

type CarouselItemProps = {
  index: number;
  itemCount: number;
  width: number;
  height: number;
  gap: number;
  layout: CarouselLayout;
  expandedWidth: number;
  collapsedWidth: number;
  scrollX: SharedValue<number>;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  children: ReactNode;
};

type CarouselItemContextValue = {
  index: number;
  itemCount: number;
  stride: number;
  layout: CarouselLayout;
  scrollX: SharedValue<number>;
  contentWidth: number;
};

type CarouselItemContentProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const CarouselItemContext = createContext<CarouselItemContextValue | null>(null);

export const CarouselItem = ({
  index,
  itemCount,
  width,
  height,
  gap,
  layout,
  expandedWidth,
  collapsedWidth,
  scrollX,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  children,
}: CarouselItemProps) => {
  const { theme } = useDesignSystem();
  const [focused, setFocused] = useState(false);
  const stride = collapsedWidth + gap;

  const animatedStyle = useAnimatedStyle(() => {
    if (layout !== "multi-browse" || itemCount <= 1) {
      return { width };
    }

    let inputRange: number[];
    let outputRange: number[];

    if (index === 0) {
      inputRange = [0, stride];
      outputRange = [expandedWidth, collapsedWidth];
    } else if (index === itemCount - 1) {
      inputRange = [(index - 1) * stride, index * stride];
      outputRange = [collapsedWidth, expandedWidth];
    } else {
      inputRange = [(index - 1) * stride, index * stride, (index + 1) * stride];
      outputRange = [collapsedWidth, expandedWidth, collapsedWidth];
    }

    return {
      width: interpolate(scrollX.value, inputRange, outputRange, Extrapolation.CLAMP),
    };
  });

  const contentWidth = layout === "multi-browse" ? expandedWidth : width;

  const content = <View style={{ flex: 1, width: "100%", height: "100%" }}>{children}</View>;

  const contextValue = useMemo(
    () => ({
      index,
      itemCount,
      stride,
      layout,
      scrollX,
      contentWidth,
    }),
    [index, itemCount, stride, layout, scrollX, contentWidth],
  );

  return (
    <CarouselItemContext.Provider value={contextValue}>
      <Animated.View
        style={[
          {
            height,
            marginRight: index === itemCount - 1 ? theme.spacing.none : gap,
            borderRadius: theme.shapes.extraLarge,
            overflow: "hidden",
            borderWidth: focused ? 2 : 0,
            borderColor: focused ? theme.colors.primary : "transparent",
          },
          animatedStyle,
        ]}
      >
        {onPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityHint={accessibilityHint}
            android_ripple={{ color: withAlpha(theme.colors.primary, theme.state.pressed) }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onPress={onPress}
            style={({ pressed }) => ({
              flex: 1,
              width: "100%",
              opacity: pressed ? 1 - theme.state.pressed : 1,
            })}
          >
            {content}
          </Pressable>
        ) : (
          content
        )}
      </Animated.View>
    </CarouselItemContext.Provider>
  );
};

export const CarouselItemContent = ({ children, style }: CarouselItemContentProps) => {
  const context = useContext(CarouselItemContext);
  const reducedMotion = useReducedMotion();
  const offsetY = componentSizes.carousel.contentOffsetY;

  const animatedStyle = useAnimatedStyle(() => {
    if (!context || context.layout !== "multi-browse" || context.itemCount <= 1) {
      return {
        opacity: 1,
        transform: [{ translateY: 0 }],
      };
    }

    const centerOffset = context.index * context.stride;
    const progress = interpolate(
      context.scrollX.value,
      [centerOffset - context.stride, centerOffset, centerOffset + context.stride],
      [0, 1, 0],
      Extrapolation.CLAMP,
    );

    return {
      opacity: progress,
      transform: [{ translateY: reducedMotion ? 0 : interpolate(progress, [0, 1], [offsetY, 0]) }],
    };
  });

  return (
    <Animated.View
      style={[
        style,
        {
          width: context?.contentWidth ?? "100%",
        },
        animatedStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
};
