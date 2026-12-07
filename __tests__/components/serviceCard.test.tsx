// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste
// validar os textos e o toque sem carregar a foto do serviço.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { ServiceCard } from "@/view/components/barbershopDetail/ServiceCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ServiceCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra nome, duração, preço e o rótulo da foto do serviço", async () => {
    await comTema(
      <ServiceCard
        name="Corte"
        duration="30 min"
        description="Corte na tesoura"
        price="R$ 40,00"
        imageUrl={null}
        onBook={jest.fn()}
      />,
    );

    expect(screen.getByText("Corte")).toBeTruthy();
    expect(screen.getByText("30 min")).toBeTruthy();
    expect(screen.getByText("R$ 40,00")).toBeTruthy();
    expect(
      screen.getByRole("image", { name: "Foto do serviço Corte" }),
    ).toBeTruthy();
  });

  it("tocar em Agendar solicita o agendamento", async () => {
    const aoAgendar = jest.fn();
    await comTema(
      <ServiceCard
        name="Corte"
        duration="30 min"
        description={null}
        price="R$ 40,00"
        imageUrl={null}
        onBook={aoAgendar}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Agendar Corte, R$ 40,00" }),
    );

    expect(aoAgendar).toHaveBeenCalledTimes(1);
  });

  it("mostra a descrição quando existe", async () => {
    await comTema(
      <ServiceCard
        name="Corte"
        duration="30 min"
        description="Corte na tesoura"
        price="R$ 40,00"
        imageUrl={null}
        onBook={jest.fn()}
      />,
    );

    expect(screen.getByText("Corte na tesoura")).toBeTruthy();
  });
});
