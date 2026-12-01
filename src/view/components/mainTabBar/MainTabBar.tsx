// Barra inferior das áreas do app. As abas visíveis dependem do papel de quem entrou
// (cliente, profissional, dono) e vêm da ViewModel; aqui só há o rótulo e o ícone de cada uma.

import { TabBar, type TabBarIconName } from "@/view/components/tabBar";

export type MainTabKey = "inicio" | "agendas" | "agenda" | "gestao" | "perfil";

export type MainTabBarProps = {
    active: MainTabKey;
    tabs: MainTabKey[];
    onNavigate: (tab: MainTabKey) => void;
};

/** Rótulo e ícones (Material Design Icons) de cada aba: contornado inativo, preenchido ativo. */
const ABAS: Record<MainTabKey, { label: string; icon: TabBarIconName; activeIcon: TabBarIconName }> = {
    inicio: { label: "Início", icon: "home-outline", activeIcon: "home" },
    agendas: { label: "Agendas", icon: "calendar-month-outline", activeIcon: "calendar-month" },
    agenda: { label: "Trabalho", icon: "clock-outline", activeIcon: "clock" },
    // Agenda e solicitações da barbearia: mesmo nome e ícone da aba do barbeiro.
    gestao: { label: "Trabalho", icon: "clock-outline", activeIcon: "clock" },
    perfil: { label: "Perfil", icon: "account-outline", activeIcon: "account" },
};

export const MainTabBar = ({ active, tabs, onNavigate }: MainTabBarProps) => (
    <TabBar
        items={tabs.map((key) => ({
            key,
            ...ABAS[key],
            selected: key === active,
            onPress: () => onNavigate(key),
        }))}
    />
);
