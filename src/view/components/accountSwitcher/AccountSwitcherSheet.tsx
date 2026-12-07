// Trocar de conta (troca-de-conta.md, issue #33): folha no padrão do menu de contas do Google
// (Material 3). A conta em uso vem primeiro, marcada; as outras abrem com um toque, sem sair da
// atual; conta com sessão vencida pede para entrar de novo; "Adicionar outra conta" no rodapé.

import { ActivityIndicator, Pressable, View } from "react-native";

import { Avatar } from "@/view/components/avatar";
import { BottomSheet } from "@/view/components/bottomSheet";
import { Button } from "@/view/components/button";
import { Icon } from "@/view/components/icon";
import { IconButton } from "@/view/components/iconButton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";

export type AccountSwitcherItem = {
    userId: string;
    name: string;
    email: string;
    avatarUrl: string | null;
    active: boolean;
    needsLogin: boolean;
};

export type AccountSwitcherSheetProps = {
    visible: boolean;
    accounts: AccountSwitcherItem[];
    /** Conta sendo aberta ou removida. */
    busyAccountId: string | null;
    error: string | null;
    onClose: () => void;
    onSelect: (account: AccountSwitcherItem) => void;
    onAdd: () => void;
    onRemove: (account: AccountSwitcherItem) => void;
};

export const AccountSwitcherSheet = ({
    visible,
    accounts,
    busyAccountId,
    error,
    onClose,
    onSelect,
    onAdd,
    onRemove,
}: AccountSwitcherSheetProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;

    return (
        <BottomSheet
            visible={visible}
            title="Trocar de conta"
            onClose={onClose}
            footer={
                <Button
                    variant="outlined"
                    size="medium"
                    fullWidth
                    onPress={onAdd}
                    disabled={busyAccountId !== null}
                    leadingIcon={(cor) => <Icon name="plus" color={cor} />}
                    style={{ borderRadius: theme.shapes.full }}
                >
                    Adicionar outra conta
                </Button>
            }
        >
            <View style={{ gap: spacing.xs }}>
                {accounts.map((conta) => {
                    const ocupada = busyAccountId === conta.userId;
                    const estado = conta.active ? "em uso" : conta.needsLogin ? "precisa entrar de novo" : "toque para usar";
                    return (
                        <View key={conta.userId} style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                            <Pressable
                                onPress={() => onSelect(conta)}
                                disabled={busyAccountId !== null}
                                accessibilityRole="button"
                                accessibilityLabel={`${conta.name}, ${conta.email}, ${estado}`}
                                accessibilityState={{ selected: conta.active, disabled: busyAccountId !== null }}
                                android_ripple={{ color: colors.onSurface }}
                                style={{
                                    flex: 1,
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.lg,
                                    minHeight: componentSizes.listItem.twoLine,
                                    paddingHorizontal: spacing.md,
                                    borderRadius: theme.shapes.large,
                                    backgroundColor: conta.active ? colors.secondaryContainer : "transparent",
                                }}
                            >
                                <Avatar name={conta.name} uri={conta.avatarUrl} size="small" />
                                <View style={{ flex: 1, gap: spacing.xs / 2 }}>
                                    <Typography variant="titleSmall" weight="700" numberOfLines={1}>
                                        {conta.name}
                                    </Typography>
                                    <Typography variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                                        {conta.email}
                                    </Typography>
                                    {conta.needsLogin ? (
                                        <Typography variant="labelSmall" color="error">
                                            Sessão expirada · toque para entrar de novo
                                        </Typography>
                                    ) : null}
                                </View>
                                {ocupada ? (
                                    <ActivityIndicator color={colors.primary} />
                                ) : conta.active ? (
                                    <Icon name="checkCircle" color={colors.primary} />
                                ) : null}
                            </Pressable>
                            {conta.active ? null : (
                                <IconButton
                                    accessibilityLabel={`Remover ${conta.name} deste aparelho`}
                                    onPress={() => onRemove(conta)}
                                    disabled={busyAccountId !== null}
                                    icon={(cor) => <Icon name="close" color={cor} />}
                                />
                            )}
                        </View>
                    );
                })}
                {error ? (
                    <Typography variant="bodyMedium" color="error" accessibilityLiveRegion="polite">
                        {error}
                    </Typography>
                ) : null}
                <Typography variant="bodySmall" color="onSurfaceVariant" style={{ paddingTop: spacing.sm }}>
                    As contas ficam salvas só neste aparelho. Sair da conta em uso tira ela da lista.
                </Typography>
            </View>
        </BottomSheet>
    );
};
