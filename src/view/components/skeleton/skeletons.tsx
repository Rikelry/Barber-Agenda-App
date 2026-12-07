// Esqueletos por tipo de tela (skeleton.md). Cada um imita as proporções do conteúdo real, só com
// tokens do tema, para a tela não "pular" quando os dados chegam. Passe um deles em
// <ScreenState loadingSkeleton={...} />; sem a prop, o ScreenState usa o ListSkeleton.

import { View } from "react-native";

import { SkeletonBlock } from "@/view/components/skeleton/SkeletonBlock";
import { useDesignSystem } from "@/view/components/themeProvider";
import { componentSizes } from "@/view/theme";

const TRES = [0, 1, 2];

/** Lista de cards horizontais: miniatura e duas linhas (barbeiros, agendamentos, serviços...). */
export const ListSkeleton = ({ items = 3 }: { items?: number }) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    return (
        <View style={{ gap: spacing.md }}>
            {Array.from({ length: items }, (_, i) => (
                <View
                    key={i}
                    style={{
                        flexDirection: "row",
                        gap: spacing.lg,
                        padding: spacing.lg,
                        minHeight: componentSizes.skeleton.card,
                        borderRadius: theme.shapes.medium,
                        backgroundColor: colors.surfaceContainerLow,
                    }}
                >
                    <SkeletonBlock
                        width={componentSizes.thumbnail.card}
                        height={componentSizes.thumbnail.card}
                        radius={theme.shapes.medium}
                    />
                    <View style={{ flex: 1, gap: spacing.sm, justifyContent: "center" }}>
                        <SkeletonBlock width="70%" />
                        <SkeletonBlock width="45%" />
                    </View>
                </View>
            ))}
        </View>
    );
};

/** Formulário: campos outlined de 56 dp e o botão de salvar em pílula. */
export const FormSkeleton = ({ fields = 4 }: { fields?: number }) => {
    const { theme } = useDesignSystem();
    return (
        <View style={{ gap: theme.spacing.lg }}>
            {Array.from({ length: fields }, (_, i) => (
                <SkeletonBlock key={i} height={componentSizes.textField.height} radius={theme.shapes.extraSmall} />
            ))}
            <SkeletonBlock height={componentSizes.textField.height} radius={theme.shapes.full} />
        </View>
    );
};

/** Grade de fotos em 3 colunas, nas medidas do PortfolioGrid. */
export const PhotoGridSkeleton = ({ rows = 3 }: { rows?: number }) => {
    const { theme } = useDesignSystem();
    const largura = `${(100 - 2 * 1.5) / 3}%` as const;
    return (
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: "1.5%", rowGap: theme.spacing.xs }}>
            {Array.from({ length: rows * 3 }, (_, i) => (
                <SkeletonBlock key={i} width={largura} height={componentSizes.portfolio.gridHeight} radius={theme.shapes.small} />
            ))}
        </View>
    );
};

/** Inspirações: a linha de subtítulo e a grade de fotos. */
export const PhotoGridScreenSkeleton = () => {
    const { theme } = useDesignSystem();
    return (
        <View style={{ gap: theme.spacing.md }}>
            <SkeletonBlock width="60%" />
            <PhotoGridSkeleton />
        </View>
    );
};

/**
 * Cabeçalho de perfil (foto grande, nome e selo) e, abaixo, o menu da conta (aba Perfil) ou a
 * grade do portfólio (detalhe do barbeiro).
 */
export const ProfileSkeleton = ({ below }: { below: "menu" | "grid" }) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    return (
        <View style={{ gap: spacing.xxl }}>
            <View style={{ alignItems: "center", gap: spacing.sm }}>
                <SkeletonBlock
                    width={componentSizes.avatar.large}
                    height={componentSizes.avatar.large}
                    radius={theme.shapes.full}
                />
                <SkeletonBlock width="50%" />
                <SkeletonBlock width="30%" height={spacing.xxl} radius={theme.shapes.extraSmall} />
            </View>
            {below === "menu" ? (
                <View style={{ gap: spacing.sm }}>
                    <SkeletonBlock width="25%" />
                    <View style={{ borderRadius: theme.shapes.large, backgroundColor: colors.surfaceContainerLow }}>
                        {TRES.map((i) => (
                            <View
                                key={i}
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.lg,
                                    paddingHorizontal: spacing.lg,
                                    minHeight: componentSizes.profileMenu.itemHeight,
                                }}
                            >
                                <SkeletonBlock
                                    width={componentSizes.avatar.small}
                                    height={componentSizes.avatar.small}
                                    radius={theme.shapes.full}
                                />
                                <View style={{ flex: 1, gap: spacing.sm }}>
                                    <SkeletonBlock width="55%" />
                                    <SkeletonBlock width="35%" />
                                </View>
                            </View>
                        ))}
                    </View>
                </View>
            ) : (
                <View style={{ gap: spacing.md }}>
                    <SkeletonBlock width="40%" />
                    <PhotoGridSkeleton rows={2} />
                    <SkeletonBlock height={componentSizes.textField.height} radius={theme.shapes.full} />
                </View>
            )}
        </View>
    );
};

/** Detalhe da barbearia: foto de capa, nome, endereço e cards de serviço. */
export const HeroSkeleton = () => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    return (
        <View style={{ gap: spacing.lg }}>
            <SkeletonBlock height={componentSizes.barbershopDetail.heroMinHeight} radius={theme.shapes.large} />
            <View style={{ gap: spacing.sm }}>
                <SkeletonBlock width="70%" />
                <SkeletonBlock width="45%" />
            </View>
            {TRES.slice(0, 2).map((i) => (
                <View
                    key={i}
                    style={{
                        flexDirection: "row",
                        gap: spacing.lg,
                        padding: spacing.md,
                        borderRadius: theme.shapes.large,
                        backgroundColor: colors.surfaceContainerLow,
                    }}
                >
                    <SkeletonBlock
                        width={componentSizes.barbershopDetail.serviceImage}
                        height={componentSizes.barbershopDetail.serviceImage}
                        radius={theme.shapes.medium}
                    />
                    <View style={{ flex: 1, gap: spacing.sm, justifyContent: "center" }}>
                        <SkeletonBlock width="60%" />
                        <SkeletonBlock width="35%" />
                    </View>
                </View>
            ))}
        </View>
    );
};

/** Foto do portfólio: a foto grande e as linhas de quem publicou e da barbearia. */
export const PhotoSkeleton = () => {
    const { theme } = useDesignSystem();
    return (
        <View style={{ gap: theme.spacing.lg }}>
            <SkeletonBlock height={componentSizes.portfolio.previewHeight} radius={theme.shapes.large} />
            <View style={{ gap: theme.spacing.sm }}>
                <SkeletonBlock width="55%" />
                <SkeletonBlock width="40%" />
            </View>
        </View>
    );
};

/** Agenda (abas Trabalho e Gestão): a faixa da semana e os cards dos horários. */
export const AgendaSkeleton = () => {
    const { theme } = useDesignSystem();
    const { spacing } = theme;
    return (
        <View style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
                {Array.from({ length: 7 }, (_, i) => (
                    <SkeletonBlock
                        key={i}
                        width="auto"
                        height={componentSizes.dayButton.height}
                        radius={theme.shapes.medium}
                        style={{ flex: 1 }}
                    />
                ))}
            </View>
            <ListSkeleton />
        </View>
    );
};
