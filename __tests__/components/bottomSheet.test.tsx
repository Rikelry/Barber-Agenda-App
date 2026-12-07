// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider no teste,
// então devolve insets fixos para a folha renderizar sem área segura nativa.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { BottomSheet } from "@/view/components/bottomSheet/BottomSheet";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("BottomSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o título como cabeçalho e o conteúdo quando visível", async () => {
    await comTema(
      <BottomSheet visible title="Nova sugestão" onClose={jest.fn()}>
        <Text>Ao vivo</Text>
      </BottomSheet>,
    );

    expect(
      screen.getByRole("header", { name: "Nova sugestão" }),
    ).toBeTruthy();
    expect(screen.getByText("Ao vivo")).toBeTruthy();
  });

  it("não mostra o conteúdo quando invisível", async () => {
    await comTema(
      <BottomSheet visible={false} title="Nova sugestão" onClose={jest.fn()}>
        <Text>Ao vivo</Text>
      </BottomSheet>,
    );

    expect(
      screen.queryByRole("header", { name: "Nova sugestão" }),
    ).toBeNull();
    expect(screen.queryByText("Ao vivo")).toBeNull();
  });

  it("tocar em Fechar dispara onClose", async () => {
    const aoFechar = jest.fn();
    await comTema(
      <BottomSheet visible title="Nova sugestão" onClose={aoFechar}>
        <Text>Ao vivo</Text>
      </BottomSheet>,
    );

    const botoes = screen.getAllByRole("button", { name: "Fechar" });
    await fireEvent.press(botoes[botoes.length - 1]);

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
