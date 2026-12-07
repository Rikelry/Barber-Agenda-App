// jest.mock de "expo-image": isola o componente nativo de imagem do Avatar para o teste
// validar os textos e os toques sem carregar a foto de verdade.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { ProfessionalCard } from "@/view/components/barbershopDetail/ProfessionalCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ProfessionalCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra nome, especialidade e o rótulo acessível do card", async () => {
    await comTema(
      <ProfessionalCard
        name="Lucas"
        specialty="Cortes masculinos"
        avatarUrl={null}
        selected={false}
        onSelect={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText("Lucas")).toBeTruthy();
    expect(screen.getByText("Cortes masculinos")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Lucas, Cortes masculinos" }),
    ).toBeTruthy();
  });

  it("tocar no card abre o perfil do profissional", async () => {
    const aoAbrir = jest.fn();
    await comTema(
      <ProfessionalCard
        name="Lucas"
        specialty={null}
        avatarUrl={null}
        selected={false}
        onSelect={jest.fn()}
        onOpen={aoAbrir}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Lucas, Barbeiro" }),
    );

    expect(aoAbrir).toHaveBeenCalledTimes(1);
  });

  it("tocar em Escolher avisa a seleção do profissional", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <ProfessionalCard
        name="Lucas"
        specialty="Cortes masculinos"
        avatarUrl={null}
        selected={false}
        onSelect={aoSelecionar}
        onOpen={jest.fn()}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Escolher Lucas para o agendamento",
      }),
    );

    expect(aoSelecionar).toHaveBeenCalledTimes(1);
  });
});
