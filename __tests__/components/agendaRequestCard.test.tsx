import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { AgendaItem } from "@/view/components/agenda/AgendaItem";
import { AgendaRequestCard } from "@/view/components/agenda/AgendaRequestCard";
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

describe("AgendaRequestCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o cliente, o serviço e o chip de status pendente", async () => {
    await comTema(
      <AgendaRequestCard
        item={pedido}
        showProfessional={false}
        busy={false}
        onOpen={jest.fn()}
        onApprove={jest.fn()}
        onReject={jest.fn()}
        onPropose={jest.fn()}
      />,
    );

    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("Corte · 15:00")).toBeTruthy();
    expect(screen.getByText("Pendente")).toBeTruthy();
  });

  it("dispara onApprove ao tocar em Aprovar", async () => {
    const aoAprovar = jest.fn();
    await comTema(
      <AgendaRequestCard
        item={pedido}
        showProfessional={false}
        busy={false}
        onOpen={jest.fn()}
        onApprove={aoAprovar}
        onReject={jest.fn()}
        onPropose={jest.fn()}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Aprovar pedido de Ana Souza" }),
    );

    expect(aoAprovar).toHaveBeenCalledTimes(1);
  });

  it("mostra o resumo da sugestão e esconde as ações quando aguarda o cliente", async () => {
    const aguardando: AgendaItem = {
      ...pedido,
      status: "awaiting_client",
      proposal: {
        startsAt: new Date(2026, 10, 17, 9, 0),
        endsAt: new Date(2026, 10, 17, 9, 30),
      },
    };

    await comTema(
      <AgendaRequestCard
        item={aguardando}
        showProfessional={false}
        busy={false}
        onOpen={jest.fn()}
        onApprove={jest.fn()}
        onReject={jest.fn()}
        onPropose={jest.fn()}
      />,
    );

    expect(screen.getByText(/Horário sugerido:/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Aprovar pedido de Ana Souza" }),
    ).toBeNull();
  });
});
