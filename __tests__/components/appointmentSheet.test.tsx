// jest.mock de "react-native-safe-area-context": o BottomSheet usa useSafeAreaInsets e não há
// SafeAreaProvider nos testes; devolvemos insets fixos para o sheet renderizar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { AgendaItem } from "@/view/components/agenda/AgendaItem";
import { AppointmentSheet } from "@/view/components/agenda/AppointmentSheet";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarItem = (status: AgendaItem["status"]): AgendaItem => ({
  id: "a1",
  status,
  clientName: "Ana Souza",
  clientPhone: "86999990000",
  serviceName: "Corte",
  professionalName: "Bruno Lima",
  durationMinutes: 30,
  startsAt: new Date(2026, 10, 16, 15, 0),
  endsAt: new Date(2026, 10, 16, 15, 30),
  proposal: null,
  rejectionReason: null,
});

const propsBase = {
  showProfessional: true,
  started: false,
  canStart: false,
  confirming: null,
  busy: false,
  message: null,
  onClose: jest.fn(),
  onApprove: jest.fn(),
  onReject: jest.fn(),
  onPropose: jest.fn(),
  onStart: jest.fn(),
  onComplete: jest.fn(),
  onAskConfirm: jest.fn(),
  onDismissConfirm: jest.fn(),
  onConfirm: jest.fn(),
};

describe("AppointmentSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra cliente, serviço e profissional nos detalhes", async () => {
    await comTema(
      <AppointmentSheet {...propsBase} item={criarItem("confirmed")} />,
    );

    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("Corte · 30 min")).toBeTruthy();
    expect(screen.getByText("Com Bruno Lima")).toBeTruthy();
  });

  it("dispara onApprove ao aprovar um pedido pendente", async () => {
    const aoAprovar = jest.fn();
    await comTema(
      <AppointmentSheet
        {...propsBase}
        item={criarItem("pending")}
        onApprove={aoAprovar}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Aprovar" }));

    expect(aoAprovar).toHaveBeenCalledTimes(1);
  });

  it("pede confirmação de cancelamento ao tocar em Cancelar horário", async () => {
    const aoPedirConfirmacao = jest.fn();
    await comTema(
      <AppointmentSheet
        {...propsBase}
        item={criarItem("confirmed")}
        canStart
        onAskConfirm={aoPedirConfirmacao}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Cancelar horário" }),
    );

    expect(aoPedirConfirmacao).toHaveBeenCalledWith("cancel");
  });
});
