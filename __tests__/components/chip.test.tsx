import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Chip } from "@/view/components/chip/Chip";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Chip", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo com papel de botão", async () => {
    await comTema(<Chip label="Filtro" onPress={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Filtro" })).toBeTruthy();
  });

  it("chama onPress ao toque", async () => {
    const aoPressionar = jest.fn();
    await comTema(<Chip label="Filtro" onPress={aoPressionar} />);

    await fireEvent.press(screen.getByRole("button", { name: "Filtro" }));

    expect(aoPressionar).toHaveBeenCalledTimes(1);
  });

  it("chama onClose ao tocar no botão remover", async () => {
    const aoFechar = jest.fn();
    await comTema(
      <Chip label="Filtro" onPress={jest.fn()} onClose={aoFechar} />,
    );

    await fireEvent.press(screen.getByLabelText("Remover"));

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
