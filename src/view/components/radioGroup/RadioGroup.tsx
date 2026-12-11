// Grupo de opções de escolha única (radio.md, Material 3 Radio button): uma linha por opção,
// com o círculo e o rótulo, alvo de toque de 48 dp na linha inteira.

import { useState } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { componentSizes, hexToRgba } from "@/view/theme";

export type RadioOption<K extends string> = { value: K; label: string };

export type RadioGroupProps<K extends string> = {
    options: RadioOption<K>[];
    selected: K | null;
    onSelect: (value: K) => void;
    /** Lido pelo leitor de tela ao entrar no grupo (ex.: "Motivo da denúncia"). */
    accessibilityLabel: string;
    disabled?: boolean;
    /** Mensagem de erro abaixo das opções (ex.: nenhuma escolhida). */
    errorText?: string;
};

export const RadioGroup = <K extends string>({
    options,
    selected,
    onSelect,
    accessibilityLabel,
    disabled = false,
    errorText,
}: RadioGroupProps<K>) => {
    const { theme } = useDesignSystem();
    const { colors, spacing, state } = theme;
    const inativo = hexToRgba(colors.onSurface, state.disabledContent);
    // Foco pelo teclado ou leitor de tela: a camada de foco do Material (state.focus) na linha.
    const [emFoco, setEmFoco] = useState<K | null>(null);

    return (
        <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
            {options.map((opcao) => {
                const marcada = opcao.value === selected;
                const corCirculo = disabled ? inativo : marcada ? colors.primary : colors.onSurfaceVariant;
                return (
                    <Pressable
                        key={opcao.value}
                        onPress={() => onSelect(opcao.value)}
                        disabled={disabled}
                        accessibilityRole="radio"
                        accessibilityLabel={opcao.label}
                        accessibilityState={{ checked: marcada, disabled }}
                        onFocus={() => setEmFoco(opcao.value)}
                        onBlur={() => setEmFoco(null)}
                        style={({ pressed }) => ({
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.md,
                            minHeight: componentSizes.touchTarget,
                            paddingHorizontal: spacing.xs,
                            borderRadius: theme.shapes.small,
                            backgroundColor: pressed
                                ? hexToRgba(colors.onSurface, state.pressed)
                                : emFoco === opcao.value
                                  ? hexToRgba(colors.onSurface, state.focus)
                                  : "transparent",
                        })}
                    >
                        <Icon name={marcada ? "radioOn" : "radioOff"} size={spacing.xl} color={corCirculo} />
                        <Typography variant="bodyLarge" style={{ flex: 1, color: disabled ? inativo : colors.onSurface }}>
                            {opcao.label}
                        </Typography>
                    </Pressable>
                );
            })}
            {errorText ? (
                <Typography variant="bodySmall" color="error" accessibilityLiveRegion="polite" style={{ paddingTop: spacing.xs }}>
                    {errorText}
                </Typography>
            ) : null}
        </View>
    );
};
