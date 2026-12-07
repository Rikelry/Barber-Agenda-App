// Esqueleto da Início (skeleton.md, issue #31): as mesmas seções da tela, na ordem e nas
// proporções reais. Próximo agendamento (foto de 88 dp), chips de categoria (36 dp), cards de
// barbearia (foto em 36 % da largura, 120 dp de altura) e o carrossel de Inspirações.

import { View } from "react-native";

import { SkeletonBlock } from "@/view/components/skeleton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes } from "@/view/theme";

const CHIPS = ["16%", "22%", "19%", "21%", "30%"] as const;
const CARDS = [0, 1, 2];
const INSPIRACOES = ["56%", "30%", "8%"] as const;

export const HomeSkeleton = () => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const { home } = componentSizes;

    return (
        <View style={{ gap: spacing.xxl, marginTop: -spacing.sm }}>
            {/* Próximo agendamento */}
            <View
                style={{
                    flexDirection: "row",
                    gap: spacing.lg,
                    padding: spacing.lg,
                    borderRadius: theme.shapes.large,
                    backgroundColor: colors.surfaceContainerLow,
                }}
            >
                <SkeletonBlock width={home.appointmentImage} height={home.appointmentImage} radius={theme.shapes.medium} />
                <View style={{ flex: 1, gap: spacing.sm, justifyContent: "center" }}>
                    <SkeletonBlock width="70%" />
                    <SkeletonBlock width="50%" />
                    <SkeletonBlock width="55%" height={spacing.xxxl} radius={theme.shapes.full} />
                </View>
            </View>

            {/* Chips de categoria */}
            <View style={{ flexDirection: "row", gap: spacing.sm, overflow: "hidden" }}>
                {CHIPS.map((largura) => (
                    <SkeletonBlock key={largura} width={largura} height={home.categoryChipHeight} radius={theme.shapes.full} />
                ))}
            </View>

            {/* Barbearias em destaque */}
            <View style={{ gap: spacing.md }}>
                {CARDS.map((i) => (
                    <View
                        key={i}
                        style={{
                            flexDirection: "row",
                            minHeight: home.barbershopMinHeight,
                            borderRadius: theme.shapes.large,
                            overflow: "hidden",
                            backgroundColor: colors.surfaceContainerLow,
                        }}
                    >
                        <SkeletonBlock width={home.barbershopImageWidth} height="100%" radius={theme.shapes.none} />
                        <View style={{ flex: 1, gap: spacing.sm, justifyContent: "center", padding: spacing.md }}>
                            <SkeletonBlock width="75%" />
                            <SkeletonBlock width="55%" />
                        </View>
                    </View>
                ))}
            </View>

            {/* Inspirações */}
            <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <SkeletonBlock width="35%" />
                    <SkeletonBlock width="20%" />
                </View>
                <View style={{ flexDirection: "row", gap: spacing.md, overflow: "hidden" }}>
                    {INSPIRACOES.map((largura) => (
                        <SkeletonBlock
                            key={largura}
                            width={largura}
                            height={componentSizes.carousel.defaultHeight}
                            radius={theme.shapes.extraLarge}
                        />
                    ))}
                </View>
            </View>
        </View>
    );
};
