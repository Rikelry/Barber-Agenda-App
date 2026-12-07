// jest.mock de "react-native-reanimated": isola o módulo de animação (usado pela árvore do carrossel) do runtime nativo no Jest.
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { CarouselIndicators } from "@/view/components/carousel/carouselIndicators";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("CarouselIndicators", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("não renderiza indicadores quando há apenas um item", async () => {
    await comTema(
      <CarouselIndicators count={1} activeIndex={0} onPress={jest.fn()} />,
    );

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renderiza um indicador para cada item da lista", async () => {
    await comTema(
      <CarouselIndicators count={3} activeIndex={0} onPress={jest.fn()} />,
    );

    expect(screen.getByLabelText("Ir para o item 1")).toBeTruthy();
    expect(screen.getByLabelText("Ir para o item 2")).toBeTruthy();
    expect(screen.getByLabelText("Ir para o item 3")).toBeTruthy();
  });

  it("marca o indicador ativo como selecionado e avisa o índice ao tocar", async () => {
    const aoIrPara = jest.fn();
    await comTema(
      <CarouselIndicators count={3} activeIndex={1} onPress={aoIrPara} />,
    );

    expect(
      screen.getByRole("button", { name: "Ir para o item 2", selected: true }),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Ir para o item 3"));

    expect(aoIrPara).toHaveBeenCalledWith(2);
  });
});
