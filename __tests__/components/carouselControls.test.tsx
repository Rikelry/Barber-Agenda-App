// jest.mock de "react-native-reanimated": isola o módulo de animação (usado pela árvore do carrossel) do runtime nativo no Jest.
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { CarouselControls } from "@/view/components/carousel/carouselControls";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("CarouselControls", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra os botões de item anterior e próximo item", async () => {
    await comTema(
      <CarouselControls
        canGoPrevious
        canGoNext
        onPrevious={jest.fn()}
        onNext={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Item anterior" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Próximo item" })).toBeTruthy();
  });

  it("avança ao tocar no botão de próximo item quando ele está habilitado", async () => {
    const aoAvancar = jest.fn();
    await comTema(
      <CarouselControls
        canGoPrevious={false}
        canGoNext
        onPrevious={jest.fn()}
        onNext={aoAvancar}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Próximo item" }));

    expect(aoAvancar).toHaveBeenCalledTimes(1);
  });

  it("desabilita o botão de item anterior no primeiro item e não dispara a ação", async () => {
    const aoVoltar = jest.fn();
    await comTema(
      <CarouselControls
        canGoPrevious={false}
        canGoNext
        onPrevious={aoVoltar}
        onNext={jest.fn()}
      />,
    );

    const anterior = screen.getByRole("button", { name: "Item anterior" });
    expect(anterior).toBeDisabled();

    await fireEvent.press(anterior);

    expect(aoVoltar).not.toHaveBeenCalled();
  });
});
