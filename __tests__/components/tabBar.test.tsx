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

import { TabBar } from "@/view/components/tabBar/TabBar";
import type { TabBarItem } from "@/view/components/tabBar/TabBar.types";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarItens = (aoTocarInicio: () => void): TabBarItem[] => [
  {
    key: "inicio",
    label: "Início",
    icon: "home-outline",
    activeIcon: "home",
    selected: true,
    onPress: aoTocarInicio,
  },
  {
    key: "agendas",
    label: "Agendas",
    icon: "calendar-month-outline",
    activeIcon: "calendar-month",
    onPress: jest.fn(),
  },
];

describe("TabBar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra cada aba com papel de aba pelo rótulo", async () => {
    await comTema(<TabBar items={criarItens(jest.fn())} />);

    expect(screen.getByRole("tab", { name: "Início" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Agendas" })).toBeTruthy();
  });

  it("marca a aba ativa como selecionada", async () => {
    await comTema(<TabBar items={criarItens(jest.fn())} />);

    expect(screen.getByRole("tab", { name: "Início" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Agendas" })).not.toBeSelected();
  });

  it("tocar numa aba dispara o onPress dela", async () => {
    const aoTocar = jest.fn();
    await comTema(<TabBar items={criarItens(aoTocar)} />);

    await fireEvent.press(screen.getByRole("tab", { name: "Início" }));

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
