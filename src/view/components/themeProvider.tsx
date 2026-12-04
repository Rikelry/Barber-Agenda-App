import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    type PropsWithChildren,
} from "react";

import { lightTheme } from "@/view/theme";

import type { DesignTheme, ThemeMode } from "@/view/theme";

export type ThemePreference = ThemeMode | "system";

export type DesignSystemContextValue = {
    theme: DesignTheme;
    mode: ThemeMode;
    preference: ThemePreference;
    setPreference: (preference: ThemePreference) => void;
    toggleTheme: () => void;
};

const DesignSystemContext =
    createContext<DesignSystemContextValue | null>(null);

export type DesignSystemProviderProps = PropsWithChildren<{
    /** Mantido por compatibilidade; o modo escuro está desativado e o app usa sempre o tema claro. */
    mode?: ThemePreference;
}>;

export const DesignSystemProvider = ({
    children,
}: DesignSystemProviderProps) => {
    // Modo escuro desativado: o app usa sempre o tema claro.
    const setPreference = useCallback((_preference: ThemePreference) => {}, []);
    const toggleTheme = useCallback(() => {}, []);

    const value = useMemo<DesignSystemContextValue>(
        () => ({
            theme: lightTheme,
            mode: "light",
            preference: "light",
            setPreference,
            toggleTheme,
        }),
        [setPreference, toggleTheme],
    );

    return (
        <DesignSystemContext.Provider value={value}>
            {children}
        </DesignSystemContext.Provider>
    );
};

export function useDesignSystem() {
    const context = useContext(DesignSystemContext);

    if (!context) {
        throw new Error(
            "useDesignSystem must be used inside DesignSystemProvider",
        );
    }

    return context;
}

export function useTheme(): DesignTheme {
    const { theme } = useDesignSystem();
    return theme;
}

export function useColors(): DesignTheme["colors"] {
    return useTheme().colors;
}
