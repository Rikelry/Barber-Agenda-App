// Barra inferior das áreas do app no Android: NavigationBar nativa do Material 3 (Jetpack Compose,
// @expo/ui). O indicador, a animação de seleção, o efeito de toque, a semântica de acessibilidade e
// a margem da barra de navegação do sistema vêm do próprio componente. As abas visíveis e a ativa
// continuam vindo da ViewModel (useTabBarViewModel), como no iOS e na web (MainTabBar.tsx).

import { Host, Icon, NavigationBar, NavigationBarItem, Text } from "@expo/ui/jetpack-compose";
import type { ImageSourcePropType } from "react-native";

import {
    MAIN_TAB_LABELS,
    type MainTabBarProps,
    type MainTabKey,
} from "@/view/components/mainTabBar/MainTabBar.types";
import { useDesignSystem } from "@/view/components/themeProvider";

export type { MainTabBarProps, MainTabKey };

/**
 * Ícones em vector drawable (XML), os mesmos do Material Design Icons da barra do iOS e da web:
 * contornado inativo e preenchido ativo (assets/images/navigation/).
 */
const ICONES: Record<MainTabKey, { icon: ImageSourcePropType; selectedIcon: ImageSourcePropType }> = {
    inicio: {
        icon: require("@/assets/images/navigation/home-outline.xml"),
        selectedIcon: require("@/assets/images/navigation/home.xml"),
    },
    agendas: {
        icon: require("@/assets/images/navigation/calendar-month-outline.xml"),
        selectedIcon: require("@/assets/images/navigation/calendar-month.xml"),
    },
    agenda: {
        icon: require("@/assets/images/navigation/clock-outline.xml"),
        selectedIcon: require("@/assets/images/navigation/clock.xml"),
    },
    // Agenda e solicitações da barbearia: mesmo nome e ícone da aba do barbeiro.
    gestao: {
        icon: require("@/assets/images/navigation/clock-outline.xml"),
        selectedIcon: require("@/assets/images/navigation/clock.xml"),
    },
    perfil: {
        icon: require("@/assets/images/navigation/account-outline.xml"),
        selectedIcon: require("@/assets/images/navigation/account.xml"),
    },
};

export const MainTabBar = ({ active, tabs, onNavigate }: MainTabBarProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    // Cores do tab-bar.md: indicador primary com o ícone onPrimary; inativo em onSurfaceVariant.
    const cores = {
        selectedIconColor: colors.onPrimary,
        selectedTextColor: colors.primary,
        selectedIndicatorColor: colors.primary,
        unselectedIconColor: colors.onSurfaceVariant,
        unselectedTextColor: colors.onSurfaceVariant,
    };

    return (
        <Host matchContents={{ vertical: true }} colorScheme="light" style={{ width: "100%" }}>
            <NavigationBar containerColor={colors.surfaceContainer}>
                {tabs.map((key) => {
                    const selecionada = key === active;
                    return (
                        <NavigationBarItem
                            key={key}
                            selected={selecionada}
                            onClick={() => onNavigate(key)}
                            colors={cores}
                        >
                            <NavigationBarItem.Icon>
                                <Icon source={ICONES[key].icon} size={spacing.xxl} />
                            </NavigationBarItem.Icon>
                            <NavigationBarItem.SelectedIcon>
                                <Icon source={ICONES[key].selectedIcon} size={spacing.xxl} />
                            </NavigationBarItem.SelectedIcon>
                            <NavigationBarItem.Label>
                                <Text style={{ fontWeight: selecionada ? "bold" : "500" }}>{MAIN_TAB_LABELS[key]}</Text>
                            </NavigationBarItem.Label>
                        </NavigationBarItem>
                    );
                })}
            </NavigationBar>
        </Host>
    );
};
