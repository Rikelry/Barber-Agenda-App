// jest.mock de "expo-image": isola o módulo nativo de imagem para o teste validar textos e
// toques sem renderizar/carregar a foto de fundo da tela de entrada.
jest.mock("expo-image", () => ({ Image: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolve
// insets fixos para o layout posicionar topo e base do sheet sem quebrar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { DesignSystemProvider } from "@/view/components/themeProvider";
import { WelcomeLayout } from "@/view/components/welcome/WelcomeLayout";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("WelcomeLayout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o nome do app e a frase de boas-vindas", async () => {
    await comTema(
      <WelcomeLayout
        sheetKey="entrar"
        collapsed
        onExpand={jest.fn()}
        onCollapse={jest.fn()}
      >
        <Text>Entrar com e-mail</Text>
      </WelcomeLayout>,
    );

    expect(screen.getByRole("header", { name: "Barber Agenda" })).toBeTruthy();
    expect(
      screen.getByText("Sua barbearia, sua agenda, seu tempo."),
    ).toBeTruthy();
  });

  it("renderiza o conteúdo recebido como children", async () => {
    await comTema(
      <WelcomeLayout
        sheetKey="entrar"
        collapsed
        onExpand={jest.fn()}
        onCollapse={jest.fn()}
      >
        <Text>Entrar com e-mail</Text>
      </WelcomeLayout>,
    );

    expect(screen.getByText("Entrar com e-mail")).toBeTruthy();
  });

  it("tocar na alça Recolher avisa onCollapse quando expandido", async () => {
    const aoRecolher = jest.fn();
    await comTema(
      <WelcomeLayout
        sheetKey="entrar"
        collapsed={false}
        onExpand={jest.fn()}
        onCollapse={aoRecolher}
      >
        <Text>Entrar com e-mail</Text>
      </WelcomeLayout>,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Recolher" }));

    expect(aoRecolher).toHaveBeenCalledTimes(1);
  });
});
