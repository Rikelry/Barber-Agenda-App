// jest.mock de "@react-native-vector-icons/material-design-icons": troca os ícones nativos
// por um componente vazio para o teste não carregar fontes.
jest.mock("@react-native-vector-icons/material-design-icons", () => ({
  __esModule: true,
  MaterialDesignIcons: () => null,
}));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider no teste,
// então devolve insets fixos para a barra renderizar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { MainTabBar } from "@/view/components/mainTabBar/MainTabBar";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("MainTabBar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo de cada aba visível", async () => {
    await comTema(
      <MainTabBar
        active="inicio"
        tabs={["inicio", "perfil"]}
        onNavigate={jest.fn()}
      />,
    );

    expect(screen.getByRole("tab", { name: "Início" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Perfil" })).toBeTruthy();
  });

  it("marca a aba ativa como selecionada", async () => {
    await comTema(
      <MainTabBar
        active="perfil"
        tabs={["inicio", "perfil"]}
        onNavigate={jest.fn()}
      />,
    );

    expect(screen.getByRole("tab", { name: "Perfil" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Início" })).not.toBeSelected();
  });

  it("tocar numa aba navega para a chave dela", async () => {
    const aoNavegar = jest.fn();
    await comTema(
      <MainTabBar
        active="inicio"
        tabs={["inicio", "perfil"]}
        onNavigate={aoNavegar}
      />,
    );

    await fireEvent.press(screen.getByRole("tab", { name: "Perfil" }));

    expect(aoNavegar).toHaveBeenCalledWith("perfil");
  });
});
