// jest.mock de "expo-image": isola o módulo nativo de imagem para o teste validar os textos,
// os rótulos e os toques sem renderizar/carregar a foto real do hero.
jest.mock("expo-image", () => ({ Image: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolve
// insets fixos para o hero posicionar o botão voltar sem quebrar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { BarbershopHero } from "@/view/components/barbershopDetail/BarbershopHero";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("BarbershopHero", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra nome, nota, endereço e status da barbearia", async () => {
    await comTema(
      <BarbershopHero
        name="Barbearia Central"
        imageUrl={null}
        address="Rua das Flores, 123"
        hoursLabel="09:00 às 20:00"
        openNow
        phone="(11) 99999-0000"
        rating={4.8}
        reviewCount={120}
        onBack={jest.fn()}
        onOpenMap={jest.fn()}
      />,
    );

    expect(screen.getByText("Barbearia Central")).toBeTruthy();
    expect(screen.getByText("4,8")).toBeTruthy();
    expect(screen.getByText(/120 avaliações/)).toBeTruthy();
    expect(screen.getByText("Rua das Flores, 123")).toBeTruthy();
    expect(screen.getByText("Aberta")).toBeTruthy();
  });

  it("tocar no botão voltar chama onBack", async () => {
    const aoVoltar = jest.fn();
    await comTema(
      <BarbershopHero
        name="Barbearia Central"
        imageUrl={null}
        address="Rua das Flores, 123"
        hoursLabel="09:00 às 20:00"
        openNow
        phone=""
        rating={null}
        reviewCount={null}
        onBack={aoVoltar}
        onOpenMap={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });

  it("tocar no endereço chama onOpenMap", async () => {
    const aoAbrirMapa = jest.fn();
    await comTema(
      <BarbershopHero
        name="Barbearia Central"
        imageUrl={null}
        address="Rua das Flores, 123"
        hoursLabel="09:00 às 20:00"
        openNow
        phone=""
        rating={null}
        reviewCount={null}
        onBack={jest.fn()}
        onOpenMap={aoAbrirMapa}
      />,
    );

    await fireEvent.press(
      screen.getByRole("link", { name: "Endereço: Rua das Flores, 123" }),
    );

    expect(aoAbrirMapa).toHaveBeenCalledTimes(1);
  });
});
