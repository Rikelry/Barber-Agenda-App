import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { CategoryChip } from "@/view/components/home/CategoryChip";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("CategoryChip", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo da categoria com papel de botão", async () => {
    await comTema(
      <CategoryChip label="Barbearia" selected={false} onPress={jest.fn()} />,
    );

    expect(screen.getByText("Barbearia")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Categoria Barbearia" }),
    ).toBeTruthy();
  });

  it("usa o rótulo de acessibilidade especial para 'Tudo'", async () => {
    await comTema(
      <CategoryChip label="Tudo" selected={true} onPress={jest.fn()} />,
    );

    expect(
      screen.getByRole("button", {
        name: "Todas as categorias",
        selected: true,
      }),
    ).toBeTruthy();
  });

  it("dispara onPress ao toque no chip", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <CategoryChip label="Barbearia" selected={false} onPress={aoTocar} />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Categoria Barbearia" }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
