import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Button } from "@/view/components/button";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Button", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o texto do rótulo com papel de botão", async () => {
    await comTema(<Button onPress={jest.fn()}>Salvar</Button>);
    expect(screen.getByRole("button", { name: "Salvar" })).toBeTruthy();
  });

  it("dispara onPress ao toque", async () => {
    const aoPressionar = jest.fn();
    await comTema(<Button onPress={aoPressionar}>Salvar</Button>);

    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(aoPressionar).toHaveBeenCalledTimes(1);
  });

  it("não dispara onPress quando está desabilitado", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <Button onPress={aoPressionar} disabled>
        Salvar
      </Button>,
    );

    const botao = screen.getByRole("button", { name: "Salvar" });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);

    expect(aoPressionar).not.toHaveBeenCalled();
  });
});
