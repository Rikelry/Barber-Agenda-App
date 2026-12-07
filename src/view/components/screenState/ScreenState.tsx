// Estados de tela exigidos pelo harness: carregando (esqueleto da tela ou indicador circular), erro
// (com tentar de novo) e vazio. No estado de conteúdo não renderiza nada; a tela mostra os dados.

import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { Button } from "@/view/components/button";
import { Icon } from "@/view/components/icon";
import { ListSkeleton } from "@/view/components/skeleton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";

export type ScreenStatus = "loading" | "error" | "empty" | "content";

export type ScreenStateProps = {
    status: ScreenStatus;
    loadingLabel: string;
    /**
     * "skeleton" (padrão): três cards de lista. "spinner": indicador circular, para telas cujo
     * conteúdo não é uma lista de cards (ex.: Meu portfólio, Meu perfil profissional).
     */
    loadingVariant?: "skeleton" | "spinner";
    /**
     * Esqueleto fiel ao layout da tela (skeleton.md), ex.: <HomeSkeleton />, <FormSkeleton />.
     * Sem ele, usa o ListSkeleton (cards de lista). Ignorado com loadingVariant="spinner".
     */
    loadingSkeleton?: ReactNode;
    errorMessage?: string | null;
    onRetry?: () => void;
    emptyTitle: string;
    emptyMessage?: string;
};

export const ScreenState = ({
    status,
    loadingLabel,
    loadingVariant = "skeleton",
    loadingSkeleton,
    errorMessage,
    onRetry,
    emptyTitle,
    emptyMessage,
}: ScreenStateProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;

    if (status === "content") return null;

    if (status === "loading" && loadingVariant === "spinner") {
        return (
            <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={loadingLabel}
                accessibilityState={{ busy: true }}
                style={{ alignItems: "center", paddingVertical: spacing.xxxl }}
            >
                <ActivityIndicator testID="screen-state-spinner" size="large" color={colors.primary} />
            </View>
        );
    }

    if (status === "loading") {
        return (
            <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={loadingLabel}
                accessibilityState={{ busy: true }}
            >
                {loadingSkeleton ?? <ListSkeleton />}
            </View>
        );
    }

    const erro = status === "error";
    return (
        <View
            accessibilityLiveRegion="polite"
            style={{ alignItems: "center", gap: spacing.md, paddingVertical: spacing.xxxl }}
        >
            <Icon
                name={erro ? "error" : "search"}
                size={spacing.huge}
                color={erro ? colors.error : colors.onSurfaceVariant}
            />
            <Typography variant="titleMedium" align="center" color={erro ? "error" : "onSurface"}>
                {erro ? "Não foi possível carregar" : emptyTitle}
            </Typography>
            {(erro ? errorMessage : emptyMessage) ? (
                <Typography variant="bodyMedium" align="center" color="onSurfaceVariant">
                    {erro ? errorMessage : emptyMessage}
                </Typography>
            ) : null}
            {erro && onRetry ? (
                <Button variant="tonal" onPress={onRetry}>
                    Tentar de novo
                </Button>
            ) : null}
        </View>
    );
};
