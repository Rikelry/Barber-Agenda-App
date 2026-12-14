// Barra inferior das áreas do app no iOS e na web (no Android, o Metro usa MainTabBar.android.tsx,
// com a NavigationBar nativa). As abas visíveis dependem do papel de quem entrou (cliente,
// profissional, dono) e vêm da ViewModel; aqui só há o rótulo e o ícone de cada uma.

import {
    MAIN_TAB_LABELS,
    type MainTabBarProps,
    type MainTabKey,
} from "@/view/components/mainTabBar/MainTabBar.types";
import { TabBar, type TabBarIconName } from "@/view/components/tabBar";

export type { MainTabBarProps, MainTabKey };

/** Ícones (Material Design Icons) de cada aba: contornado inativo, preenchido ativo. */
const ICONES: Record<MainTabKey, { icon: TabBarIconName; activeIcon: TabBarIconName }> = {
    inicio: { icon: "home-outline", activeIcon: "home" },
    agendas: { icon: "calendar-month-outline", activeIcon: "calendar-month" },
    agenda: { icon: "clock-outline", activeIcon: "clock" },
    // Agenda e solicitações da barbearia: mesmo nome e ícone da aba do barbeiro.
    gestao: { icon: "clock-outline", activeIcon: "clock" },
    perfil: { icon: "account-outline", activeIcon: "account" },
};

export const MainTabBar = ({ active, tabs, onNavigate }: MainTabBarProps) => (
    <TabBar
        items={tabs.map((key) => ({
            key,
            label: MAIN_TAB_LABELS[key],
            ...ICONES[key],
            selected: key === active,
            onPress: () => onNavigate(key),
        }))}
    />
);
