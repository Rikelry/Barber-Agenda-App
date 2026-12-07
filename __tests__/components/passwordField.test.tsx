import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { PasswordField } from "@/view/components/passwordField/PasswordField";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("PasswordField", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo e o botão de mostrar senha", async () => {
    await comTema(<PasswordField label="Senha" />);

    expect(screen.getByLabelText("Senha")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mostrar senha" })).toBeTruthy();
  });

  it("ao tocar no olho, passa a ocultar a senha digitada", async () => {
    await comTema(<PasswordField label="Senha" />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Mostrar senha" }),
    );

    expect(screen.getByRole("button", { name: "Esconder senha" })).toBeTruthy();
    expect(screen.getByLabelText("Senha")).toHaveProp(
      "secureTextEntry",
      false,
    );
  });

  it("digitar avisa quem escuta", async () => {
    const aoMudar = jest.fn();
    await comTema(<PasswordField label="Senha" onChangeText={aoMudar} />);

    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo123");

    expect(aoMudar).toHaveBeenCalledWith("segredo123");
  });
});
