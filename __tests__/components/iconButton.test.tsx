import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { IconButton } from "@/view/components/iconButton/IconButton";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("IconButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo acessível e o ícone como botão", async () => {
    await comTema(
      <IconButton
        accessibilityLabel="Abrir menu"
        icon={() => <Text>⋮</Text>}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Abrir menu" })).toBeTruthy();
    expect(screen.getByText("⋮")).toBeTruthy();
  });

  it("dispara onPress ao toque", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <IconButton
        accessibilityLabel="Abrir menu"
        icon={() => <Text>⋮</Text>}
        onPress={aoPressionar}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Abrir menu" }));

    expect(aoPressionar).toHaveBeenCalledTimes(1);
  });

  it("não dispara onPress quando está desabilitado", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <IconButton
        accessibilityLabel="Abrir menu"
        icon={() => <Text>⋮</Text>}
        onPress={aoPressionar}
        disabled
      />,
    );

    const botao = screen.getByRole("button", { name: "Abrir menu" });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);

    expect(aoPressionar).not.toHaveBeenCalled();
  });
});
