import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { TextField } from "@/view/components/textField";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("TextField", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo e o texto de exemplo", async () => {
    await comTema(<TextField label="Nome" placeholder="Digite seu nome" />);

    expect(screen.getByLabelText("Nome")).toBeTruthy();
    expect(screen.getByPlaceholderText("Digite seu nome")).toBeTruthy();
  });

  it("digitar atualiza o valor exibido e avisa quem escuta", async () => {
    const aoMudar = jest.fn();
    await comTema(<TextField label="Nome" onChangeText={aoMudar} />);

    await fireEvent.changeText(screen.getByLabelText("Nome"), "João");

    expect(aoMudar).toHaveBeenCalledWith("João");
    expect(screen.getByDisplayValue("João")).toBeTruthy();
  });

  it("mostra a mensagem de erro no estado de erro", async () => {
    await comTema(<TextField label="Nome" errorText="Campo obrigatório" />);

    expect(screen.getByText("Campo obrigatório")).toBeTruthy();
  });
});
