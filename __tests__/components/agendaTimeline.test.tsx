import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type {
  AgendaItem,
  AgendaTimelineEntry,
} from "@/view/components/agenda/AgendaItem";
import { AgendaTimeline } from "@/view/components/agenda/AgendaTimeline";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const atendimento: AgendaItem = {
  id: "a1",
  status: "confirmed",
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

describe("AgendaTimeline", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra a hora, o cliente e o serviço do horário", async () => {
    const entries: AgendaTimelineEntry<AgendaItem>[] = [
      { kind: "appointment", appointment: atendimento },
    ];

    await comTema(
      <AgendaTimeline
        entries={entries}
        showProfessional={false}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText("15:00")).toBeTruthy();
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("Corte")).toBeTruthy();
  });

  it("abre os detalhes do horário ao tocar no card", async () => {
    const aoAbrir = jest.fn();
    const entries: AgendaTimelineEntry<AgendaItem>[] = [
      { kind: "appointment", appointment: atendimento },
    ];

    await comTema(
      <AgendaTimeline
        entries={entries}
        showProfessional={false}
        onOpen={aoAbrir}
      />,
    );

    await fireEvent.press(
      screen.getByLabelText(/^15:00 às 15:30, Ana Souza, Corte$/),
    );

    expect(aoAbrir).toHaveBeenCalledWith(atendimento);
  });

  it("mostra a faixa livre quando há intervalo sem horário", async () => {
    const entries: AgendaTimelineEntry<AgendaItem>[] = [
      { kind: "appointment", appointment: atendimento },
      {
        kind: "free",
        startsAt: new Date(2026, 10, 16, 15, 30),
        endsAt: new Date(2026, 10, 16, 16, 0),
      },
    ];

    await comTema(
      <AgendaTimeline
        entries={entries}
        showProfessional={false}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText("Livre até 16:00")).toBeTruthy();
    expect(screen.getByLabelText("Livre das 15:30 às 16:00")).toBeTruthy();
  });
});
