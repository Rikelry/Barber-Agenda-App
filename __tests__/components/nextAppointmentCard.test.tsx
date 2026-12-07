// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste focar nos rótulos e no toque.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { NextAppointmentCard } from "@/view/components/home/NextAppointmentCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const props = {
  barbershopName: "Barbearia Central",
  imageUrl: null,
  dateLabel: "Amanhã, 25 Nov",
  time: "15:00",
  serviceName: "Corte degradê",
  professionalName: "João",
  status: "confirmed" as const,
};

describe("NextAppointmentCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra barbearia, data, hora e serviço do próximo agendamento", async () => {
    await comTema(<NextAppointmentCard {...props} onPress={jest.fn()} />);

    expect(screen.getByText("Seu próximo agendamento")).toBeTruthy();
    expect(screen.getByText("Barbearia Central")).toBeTruthy();
    expect(screen.getByText("Amanhã, 25 Nov · 15:00")).toBeTruthy();
    expect(screen.getByText("Corte degradê · João")).toBeTruthy();
  });

  it("mostra o selo com o status do agendamento", async () => {
    await comTema(<NextAppointmentCard {...props} onPress={jest.fn()} />);

    expect(screen.getByText("Confirmado")).toBeTruthy();
  });

  it("dispara onPress ao toque e descreve tudo no rótulo acessível", async () => {
    const aoTocar = jest.fn();
    await comTema(<NextAppointmentCard {...props} onPress={aoTocar} />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Seu próximo agendamento: Barbearia Central, Amanhã, 25 Nov às 15:00, Corte degradê com João, Confirmado",
      }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
