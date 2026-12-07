// jest.mock de "react-native-safe-area-context": isola o módulo de área segura (não há
// SafeAreaProvider nos testes) devolvendo insets fixos para o cabeçalho renderizar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { HomeHeader } from "@/view/components/home/HomeHeader";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("HomeHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o nome do app e o campo de busca", async () => {
    await comTema(
      <HomeHeader
        userName="Lucas"
        avatarUrl={null}
        onProfile={jest.fn()}
        search=""
        onSearchChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Barber Agenda")).toBeTruthy();
    expect(
      screen.getByPlaceholderText("Buscar barbearia ou endereço"),
    ).toBeTruthy();
  });

  it("digitar na busca avisa quem escuta", async () => {
    const aoMudarBusca = jest.fn();
    await comTema(
      <HomeHeader
        userName="Lucas"
        avatarUrl={null}
        onProfile={jest.fn()}
        search=""
        onSearchChange={aoMudarBusca}
      />,
    );

    await fireEvent.changeText(
      screen.getByLabelText("Buscar barbearias"),
      "central",
    );

    expect(aoMudarBusca).toHaveBeenCalledWith("central");
  });

  it("tocar no avatar abre o perfil", async () => {
    const aoAbrirPerfil = jest.fn();
    await comTema(
      <HomeHeader
        userName="Lucas"
        avatarUrl={null}
        onProfile={aoAbrirPerfil}
        search=""
        onSearchChange={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByLabelText("Abrir meu perfil"));

    expect(aoAbrirPerfil).toHaveBeenCalledTimes(1);
  });
});
