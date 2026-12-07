// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider no teste,
// então devolve insets fixos para o menu posicionar-se sem área segura nativa.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { OverflowMenu } from "@/view/components/overflowMenu/OverflowMenu";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("OverflowMenu", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("abre o menu ao tocar no botão e mostra os itens", async () => {
    await comTema(
      <OverflowMenu
        items={[
          { key: "editar", label: "Editar barbearia", onPress: jest.fn() },
        ]}
      />,
    );

    expect(
      screen.queryByRole("menuitem", { name: "Editar barbearia" }),
    ).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Mais opções" }));

    expect(
      screen.getByRole("menuitem", { name: "Editar barbearia" }),
    ).toBeTruthy();
  });

  it("tocar num item executa a ação e fecha o menu", async () => {
    const aoEditar = jest.fn();
    await comTema(
      <OverflowMenu
        items={[
          { key: "editar", label: "Editar barbearia", onPress: aoEditar },
        ]}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Mais opções" }));
    await fireEvent.press(
      screen.getByRole("menuitem", { name: "Editar barbearia" }),
    );

    expect(aoEditar).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("menuitem", { name: "Editar barbearia" }),
    ).toBeNull();
  });

  it("tocar fora fecha o menu e esconde os itens", async () => {
    await comTema(
      <OverflowMenu
        items={[
          { key: "editar", label: "Editar barbearia", onPress: jest.fn() },
        ]}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Mais opções" }));
    await fireEvent.press(screen.getByRole("button", { name: "Fechar menu" }));

    expect(
      screen.queryByRole("menuitem", { name: "Editar barbearia" }),
    ).toBeNull();
  });
});
