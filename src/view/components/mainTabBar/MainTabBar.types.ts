// Tipos e rótulos da barra inferior, comuns às duas implementações: a nativa do Android
// (MainTabBar.android.tsx, Jetpack Compose) e a de React Native (MainTabBar.tsx, iOS e web).

export type MainTabKey = "inicio" | "agendas" | "agenda" | "gestao" | "perfil";

export type MainTabBarProps = {
    active: MainTabKey;
    tabs: MainTabKey[];
    onNavigate: (tab: MainTabKey) => void;
};

/** Rótulo de cada aba. Agenda (barbeiro) e Gestão (dono) se chamam Trabalho. */
export const MAIN_TAB_LABELS: Record<MainTabKey, string> = {
    inicio: "Início",
    agendas: "Agendas",
    agenda: "Trabalho",
    gestao: "Trabalho",
    perfil: "Perfil",
};
