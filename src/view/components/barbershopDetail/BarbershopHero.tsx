// Topo do detalhe da barbearia: foto em largura total (cerca de 29% da altura da tela) com os
// cantos inferiores arredondados, botão voltar redondo sobre a foto (e, à direita, a ação de
// denunciar ou moderar, quando houver) e, na base, um degradê
// escuro com nome, nota (quando houver), endereço, horário de hoje, status e telefone. Tocar no
// endereço abre o app de mapas.

import { Image } from "expo-image";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/view/components/icon";
import { OpenBadge } from "@/view/components/statusBadge";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail";
import { Typography } from "@/view/components/typography";
import { componentSizes, overlay, withAlpha } from "@/view/theme";

const DEGRADE = require("@/assets/images/barbearia/degrade-escuro.svg");

export type BarbershopHeroProps = {
    name: string;
    imageUrl: string | null;
    address: string;
    /** Ex.: "09:00 às 20:00" ou "Fechada hoje". */
    hoursLabel: string;
    openNow: boolean;
    /** Telefone já formatado; vazio não mostra a linha. */
    phone: string;
    rating: number | null;
    reviewCount: number | null;
    onBack: () => void;
    /** Toque no endereço: abre no app de mapas. */
    onOpenMap: () => void;
    /** Botão redondo no topo direito (ex.: Denunciar barbearia, Moderar barbearia). */
    action?: { icon: string; label: string; onPress: () => void } | null;
};

export const BarbershopHero = ({
    name,
    imageUrl,
    address,
    hoursLabel,
    openNow,
    phone,
    rating,
    reviewCount,
    onBack,
    onOpenMap,
    action,
}: BarbershopHeroProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const alturaFoto = Math.max(componentSizes.barbershopDetail.heroMinHeight, Math.round(height * componentSizes.barbershopDetail.heroRatio));
    const branco = overlay.onScrim;
    const icone = spacing.lg + spacing.xs;

    const linha = (nome: string, texto: string, extra?: React.ReactNode) => (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Icon name={nome} size={icone} color={branco} />
            <Typography variant="bodyMedium" numberOfLines={2} style={{ color: branco, flexShrink: 1 }}>
                {texto}
            </Typography>
            {extra}
        </View>
    );

    // Botões redondos sobre a foto, no alto (voltar à esquerda, ação à direita).
    const botaoRedondo = (icon: string, label: string, onPress: () => void, lado: { left: number } | { right: number }) => (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={spacing.xs}
            style={({ pressed }) => ({
                position: "absolute",
                top: insets.top + spacing.sm,
                ...lado,
                width: componentSizes.touchTarget,
                height: componentSizes.touchTarget,
                borderRadius: theme.shapes.full,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: withAlpha(overlay.scrim, overlay.controlScrim),
                opacity: pressed ? 1 - theme.state.pressed : 1,
            })}
        >
            <Icon name={icon} size={spacing.xxl} color={branco} />
        </Pressable>
    );

    return (
        <View
            style={{
                height: alturaFoto,
                borderBottomLeftRadius: theme.shapes.extraLarge,
                borderBottomRightRadius: theme.shapes.extraLarge,
                overflow: "hidden",
                backgroundColor: colors.primary,
            }}
        >
            <Thumbnail
                uri={imageUrl}
                label={`Foto da ${name}`}
                width="100%"
                height="100%"
                radius={theme.shapes.none}
                placeholder={
                    // Sem foto: o ícone fica no alto, na linha do voltar, para não ficar por baixo do nome.
                    <View
                        style={[
                            StyleSheet.absoluteFill,
                            { alignItems: "center", paddingTop: insets.top + spacing.sm + (componentSizes.touchTarget - spacing.xxxl) / 2 },
                        ]}
                    >
                        <Icon name="store" size={spacing.xxxl} color={colors.onPrimaryContainer} />
                    </View>
                }
            />
            <Image
                source={DEGRADE}
                contentFit="fill"
                accessible={false}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
            />

            {botaoRedondo("back", "Voltar", onBack, { left: spacing.lg })}
            {action ? botaoRedondo(action.icon, action.label, action.onPress, { right: spacing.lg }) : null}

            <View style={{ position: "absolute", left: spacing.lg, right: spacing.lg, bottom: spacing.xl, gap: spacing.xs }}>
                <Typography variant="titleLarge" weight="700" numberOfLines={1} accessibilityRole="header" style={{ color: branco }}>
                    {name}
                </Typography>
                {rating !== null ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                        <Icon name="star" size={icone} color={colors.primaryFixed} />
                        <Typography variant="bodyMedium" style={{ color: branco }}>
                            <Typography variant="bodyMedium" weight="700" style={{ color: branco }}>
                                {rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                            </Typography>
                            {reviewCount !== null ? ` (${reviewCount} avaliações)` : ""}
                        </Typography>
                    </View>
                ) : null}
                {/* Sublinhado indica o link; o hitSlop leva o alvo de toque a 48 dp. */}
                <Pressable
                    onPress={onOpenMap}
                    accessibilityRole="link"
                    accessibilityLabel={`Endereço: ${address}`}
                    accessibilityHint="Abre no app de mapas"
                    hitSlop={spacing.md}
                    style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.sm,
                        opacity: pressed ? 1 - theme.state.pressed : 1,
                    })}
                >
                    <Icon name="location" size={icone} color={branco} />
                    <Typography
                        variant="bodyMedium"
                        numberOfLines={2}
                        style={{ color: branco, flexShrink: 1, textDecorationLine: "underline" }}
                    >
                        {address}
                    </Typography>
                </Pressable>
                {linha("clock", hoursLabel, <OpenBadge open={openNow} />)}
                {phone ? linha("phone", phone) : null}
            </View>
        </View>
    );
};
