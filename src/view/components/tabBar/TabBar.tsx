import { Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons";

import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { componentSizes, withAlpha } from "@/view/theme";

import type { TabBarProps } from "@/view/components/tabBar/TabBar.types";

/**
 * tab-bar.md, M3 Expressive (flexible navigation bar): barra plana de 64 dp em surfaceContainer.
 * No celular, cada item tem o ícone dentro do indicador em pílula (56 × 32) e o rótulo embaixo;
 * a partir de 600 dp de largura, ícone e rótulo ficam lado a lado dentro da pílula (40 de altura).
 * Ícones do Material Design Icons (MaterialCommunityIcons): contornado quando inativo e preenchido,
 * em onPrimary sobre a pílula primary, quando selecionado.
 */
export const TabBar = ({ items, style }: TabBarProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const tamanhos = componentSizes.tabBar;
    const horizontal = width >= tamanhos.horizontalMinWidth;

    return (
        <View
            accessibilityRole="tablist"
            style={[
                {
                    flexDirection: "row",
                    justifyContent: horizontal ? "center" : "space-between",
                    gap: horizontal ? spacing.xxl : spacing.none,
                    minHeight: tamanhos.height + insets.bottom,
                    paddingHorizontal: spacing.sm,
                    paddingBottom: insets.bottom,
                    alignItems: "center",
                    backgroundColor: colors.surfaceContainer,
                },
                style,
            ]}
        >
            {items.map((item) => {
                const selected = Boolean(item.selected);
                // Selecionado: pílula preenchida em primary com o ícone claro (onPrimary).
                const corIcone = selected ? colors.onPrimary : colors.onSurfaceVariant;
                const corRotulo = selected ? (horizontal ? colors.onPrimary : colors.primary) : colors.onSurfaceVariant;
                const rotulo = (
                    <Typography variant="labelMedium" weight={selected ? "700" : "500"} numberOfLines={1} style={{ color: corRotulo }}>
                        {item.label}
                    </Typography>
                );
                return (
                    <Pressable
                        key={item.key}
                        accessibilityRole="tab"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected, disabled: Boolean(item.disabled) }}
                        disabled={item.disabled}
                        onPress={item.onPress}
                        style={{
                            flex: horizontal ? undefined : 1,
                            minWidth: componentSizes.touchTarget,
                            minHeight: tamanhos.height,
                            alignItems: "center",
                            justifyContent: "center",
                            gap: spacing.xs,
                            opacity: item.disabled ? theme.state.disabledContent : 1,
                        }}
                    >
                        {({ pressed }) => {
                            // O indicador mostra o estado pressionado também nos itens inativos (camada de estado do M3).
                            const fundo = selected
                                ? colors.primary
                                : pressed
                                  ? withAlpha(colors.onSurfaceVariant, theme.state.pressed)
                                  : "transparent";
                            return horizontal ? (
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: spacing.sm,
                                        height: tamanhos.horizontalIndicatorHeight,
                                        paddingHorizontal: spacing.lg,
                                        borderRadius: theme.shapes.full,
                                        backgroundColor: fundo,
                                    }}
                                >
                                    <MaterialDesignIcons name={selected ? item.activeIcon : item.icon} size={spacing.xxl} color={corIcone} accessible={false} />
                                    {rotulo}
                                </View>
                            ) : (
                                <>
                                    <View
                                        style={{
                                            width: tamanhos.indicatorWidth,
                                            height: tamanhos.indicatorHeight,
                                            alignItems: "center",
                                            justifyContent: "center",
                                            borderRadius: theme.shapes.full,
                                            backgroundColor: fundo,
                                        }}
                                    >
                                        <MaterialDesignIcons name={selected ? item.activeIcon : item.icon} size={spacing.xxl} color={corIcone} accessible={false} />
                                    </View>
                                    {rotulo}
                                </>
                            );
                        }}
                    </Pressable>
                );
            })}
        </View>
    );
};
