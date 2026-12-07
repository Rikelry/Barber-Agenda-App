// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste focar nos rótulos e no toque.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { BarbershopCard } from "@/view/components/home/BarbershopCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("BarbershopCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o nome e o rótulo acessível com o local", async () => {
    await comTema(
      <BarbershopCard
        name="Barbearia Central"
        location="São Paulo"
        imageUrl={null}
        rating={null}
        reviewCount={null}
        distanceKm={null}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Barbearia Central")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Barbearia Central, São Paulo" }),
    ).toBeTruthy();
  });

  it("inclui distância, nota e avaliações no rótulo quando existem", async () => {
    await comTema(
      <BarbershopCard
        name="Barbearia Central"
        location="São Paulo"
        imageUrl={null}
        rating={4.8}
        reviewCount={12}
        distanceKm={2.5}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("São Paulo · 2,5 km")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Barbearia Central, São Paulo · 2,5 km, nota 4,8 (12 avaliações)",
      }),
    ).toBeTruthy();
  });

  it("dispara onPress ao toque no card", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <BarbershopCard
        name="Barbearia Central"
        location="São Paulo"
        imageUrl={null}
        rating={null}
        reviewCount={null}
        distanceKm={null}
        onPress={aoTocar}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Barbearia Central, São Paulo" }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
