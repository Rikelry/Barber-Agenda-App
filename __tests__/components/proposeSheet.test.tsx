// jest.mock de "react-native-safe-area-context": o BottomSheet usa useSafeAreaInsets e não há
// SafeAreaProvider nos testes; devolvemos insets fixos para o sheet renderizar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { AgendaItem } from "@/view/components/agenda/AgendaItem";
import { ProposeSheet } from "@/view/components/agenda/ProposeSheet";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const pedido: AgendaItem = {
  id: "a1",
  status: "pending",
  clientName: "Ana Souza",
  clientPhone: "86999990000",
  serviceName: "Corte",
  professionalName: "Bruno Lima",
  durationMinutes: 30,
  startsAt: new Date(2026, 10, 16, 15, 0),
  endsAt: new Date(2026, 10, 16, 15, 30),
  proposal: null,
  rejectionReason: null,
};

const propsBase = {
  item: pedido,
  week: [],
  canGoToPreviousWeek: false,
  slotsStatus: "content" as const,
  slots: ["09:00", "10:00"],
  time: null,
  sending: false,
  errors: {},
  message: null,
  onClose: jest.fn(),
  onSelectDate: jest.fn(),
  onPreviousWeek: jest.fn(),
  onNextWeek: jest.fn(),
  onSelectTime: jest.fn(),
  onRetrySlots: jest.fn(),
  onSend: jest.fn(),
};

describe("ProposeSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o pedido do cliente e os horários livres", async () => {
    await comTema(<ProposeSheet {...propsBase} />);

    expect(screen.getByText(/Ana Souza pediu Corte para/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "09:00, disponível" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "10:00, disponível" }),
    ).toBeTruthy();
  });

  it("dispara onSelectTime ao escolher um horário", async () => {
    const aoSelecionarHora = jest.fn();
    await comTema(<ProposeSheet {...propsBase} onSelectTime={aoSelecionarHora} />);

    await fireEvent.press(
      screen.getByRole("button", { name: "09:00, disponível" }),
    );

    expect(aoSelecionarHora).toHaveBeenCalledWith("09:00");
  });

  it("envia a sugestão ao tocar em Enviar sugestão", async () => {
    const aoEnviar = jest.fn();
    await comTema(<ProposeSheet {...propsBase} time="09:00" onSend={aoEnviar} />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Enviar sugestão" }),
    );

    expect(aoEnviar).toHaveBeenCalledTimes(1);
  });
});
