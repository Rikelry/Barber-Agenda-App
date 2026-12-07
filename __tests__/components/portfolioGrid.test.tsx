// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste focar nos rótulos e no toque.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { PortfolioGrid } from "@/view/components/portfolioGrid/PortfolioGrid";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("PortfolioGrid", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra a célula 'Adicionar' e dispara onAdd ao toque quando onAdd existe", async () => {
    const aoAdicionar = jest.fn();
    await comTema(
      <PortfolioGrid photos={[]} onOpen={jest.fn()} onAdd={aoAdicionar} />,
    );

    expect(screen.getByText("Adicionar")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Adicionar foto ao portfólio" }),
    );

    expect(aoAdicionar).toHaveBeenCalledTimes(1);
  });

  it("renderiza cada foto com rótulo e dispara onOpen com o id ao toque", async () => {
    const aoAbrir = jest.fn();
    await comTema(
      <PortfolioGrid
        photos={[
          { id: "a", imageUrl: "file://a.jpg", caption: "Degradê" },
          { id: "b", imageUrl: "file://b.jpg", caption: null },
        ]}
        onOpen={aoAbrir}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Foto: Degradê" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foto: corte" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Foto: Degradê" }));

    expect(aoAbrir).toHaveBeenCalledWith("a");
  });

  it("sem onAdd não mostra a célula 'Adicionar'", async () => {
    await comTema(
      <PortfolioGrid
        photos={[{ id: "a", imageUrl: "file://a.jpg", caption: "Degradê" }]}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.queryByText("Adicionar")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Adicionar foto ao portfólio" }),
    ).toBeNull();
  });
});
