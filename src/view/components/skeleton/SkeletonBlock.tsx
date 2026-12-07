// Bloco do esqueleto de carregamento (skeleton.md): retângulo em surfaceContainerHighest que ocupa
// o lugar de uma foto, linha de texto, campo ou botão enquanto os dados chegam. Decorativo: quem
// anuncia o carregamento é o contêiner do ScreenState (progressbar).

import { View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";

import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes } from "@/view/theme";

export type SkeletonBlockProps = {
    width?: DimensionValue;
    /** Padrão: uma linha de texto (componentSizes.skeleton.line). */
    height?: DimensionValue;
    /** Padrão: shapes.extraSmall, o canto de uma linha de texto. */
    radius?: number;
    style?: StyleProp<ViewStyle>;
};

export const SkeletonBlock = ({ width = "100%", height = componentSizes.skeleton.line, radius, style }: SkeletonBlockProps) => {
    const { theme } = useDesignSystem();
    return (
        <View
            accessible={false}
            style={[
                {
                    width,
                    height,
                    borderRadius: radius ?? theme.shapes.extraSmall,
                    backgroundColor: theme.colors.surfaceContainerHighest,
                },
                style,
            ]}
        />
    );
};
