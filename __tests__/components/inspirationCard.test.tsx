// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste focar nos rótulos e no toque.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { InspirationCard } from "@/view/components/home/InspirationCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("InspirationCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o título e o rótulo acessível com o autor", async () => {
    await comTema(
      <InspirationCard
        title="Corte degradê"
        imageUrl="file://corte.jpg"
        author="por Alessandro"
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Corte degradê")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Corte degradê, por Alessandro" }),
    ).toBeTruthy();
  });

  it("descreve a foto do corte para leitores de tela", async () => {
    await comTema(
      <InspirationCard
        title="Corte degradê"
        imageUrl="file://corte.jpg"
        author="por Alessandro"
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByLabelText("Foto do corte Corte degradê")).toBeTruthy();
  });

  it("dispara onPress ao toque no card", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <InspirationCard
        title="Corte degradê"
        imageUrl="file://corte.jpg"
        author="por Alessandro"
        onPress={aoTocar}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Corte degradê, por Alessandro" }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
