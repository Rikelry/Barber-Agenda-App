// Opção de tipo de conta (cadastro e completar cadastro): cartão de rádio com ícone, título e
// descrição. A escolhida ganha a borda em primary e o fundo surfaceContainer.

import { Pressable, View } from "react-native";

import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";

export type AccountTypeOptionProps = {
    icon: string;
    title: string;
    description: string;
    selected: boolean;
    onPress: () => void;
};

export const AccountTypeOption = ({ icon, title, description, selected, onPress }: AccountTypeOptionProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityLabel={`${title}. ${description}`}
            accessibilityState={{ checked: selected }}
            style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.lg,
                padding: spacing.lg,
                borderRadius: theme.shapes.large,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? colors.primary : colors.outlineVariant,
                backgroundColor: selected ? colors.surfaceContainer : colors.surface,
            }}
        >
            <View
                style={{
                    width: componentSizes.avatar.medium,
                    height: componentSizes.avatar.medium,
                    borderRadius: theme.shapes.medium,
                    backgroundColor: colors.primaryContainer,
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Icon name={icon} color={colors.onPrimaryContainer} />
            </View>
            <View style={{ flex: 1, gap: spacing.xs / 2 }}>
                <Typography variant="titleMedium" weight="700">
                    {title}
                </Typography>
                <Typography variant="bodyMedium" color="onSurfaceVariant">
                    {description}
                </Typography>
            </View>
        </Pressable>
    );
};
