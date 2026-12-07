import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { ExtendedFAB } from "@/view/components/fab/ExtendedFAB";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ExtendedFAB", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo como texto e como botão", async () => {
    await comTema(
      <ExtendedFAB
        label="Novo agendamento"
        icon={() => <Text>+</Text>}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Novo agendamento")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Novo agendamento" }),
    ).toBeTruthy();
  });

  it("dispara onPress ao toque", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <ExtendedFAB label="Novo agendamento" onPress={aoPressionar} />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Novo agendamento" }),
    );

    expect(aoPressionar).toHaveBeenCalledTimes(1);
  });

  it("não dispara onPress quando está desabilitado", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <ExtendedFAB label="Novo agendamento" onPress={aoPressionar} disabled />,
    );

    const botao = screen.getByRole("button", { name: "Novo agendamento" });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);

    expect(aoPressionar).not.toHaveBeenCalled();
  });
});
