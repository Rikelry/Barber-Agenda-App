// jest.mock de "expo-symbols": o ScreenHeader renderiza um Icon (módulo nativo de SF
// Symbols) no botão Voltar; o mock evita render nativo e deixa o teste focar nos rótulos.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { ScreenHeader } from "@/view/components/screenHeader/ScreenHeader";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ScreenHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o título com papel de cabeçalho", async () => {
    await comTema(<ScreenHeader title="Agendamentos" />);

    expect(screen.getByRole("header", { name: "Agendamentos" })).toBeTruthy();
  });

  it("mostra o botão Voltar e dispara onBack ao toque", async () => {
    const aoVoltar = jest.fn();
    await comTema(<ScreenHeader title="Agendamentos" onBack={aoVoltar} />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });

  it("não mostra o botão Voltar quando não há callback", async () => {
    await comTema(<ScreenHeader title="Agendamentos" />);

    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
  });
});
