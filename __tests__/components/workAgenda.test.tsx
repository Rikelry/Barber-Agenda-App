// jest.mock de "react-native-safe-area-context": os sheets internos (BottomSheet) usam
// useSafeAreaInsets e não há SafeAreaProvider nos testes; devolvemos insets fixos.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { AgendaItem } from "@/view/components/agenda/AgendaItem";
import {
  WorkAgenda,
  type WorkAgendaActions,
  type WorkAgendaState,
} from "@/view/components/agenda/WorkAgenda";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const solicitacao: AgendaItem = {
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

const criarEstado = (
  over: Partial<WorkAgendaState<AgendaItem>> = {},
): WorkAgendaState<AgendaItem> => ({
  status: "content",
  errorMessage: null,
  showProfessional: false,
  week: [],
  canGoToPreviousWeek: false,
  closed: false,
  requests: [],
  otherDaysRequests: 0,
  day: [],
  loadedAt: new Date(2026, 10, 16, 12, 0).getTime(),
  details: null,
  confirming: null,
  proposal: null,
  rejection: null,
  actingId: null,
  detailsMessage: null,
  ...over,
});

const criarAcoes = (): WorkAgendaActions<AgendaItem> => ({
  selectDate: jest.fn(),
  previousWeek: jest.fn(),
  nextWeek: jest.fn(),
  retry: jest.fn(),
  showNextRequest: jest.fn(),
  approve: jest.fn(),
  openDetails: jest.fn(),
  closeDetails: jest.fn(),
  start: jest.fn(),
  complete: jest.fn(),
  askConfirm: jest.fn(),
  dismissConfirm: jest.fn(),
  confirm: jest.fn(),
  askReject: jest.fn(),
  changeRejectReason: jest.fn(),
  dismissReject: jest.fn(),
  confirmReject: jest.fn(),
  openProposal: jest.fn(),
  closeProposal: jest.fn(),
  proposalSelectDate: jest.fn(),
  proposalPreviousWeek: jest.fn(),
  proposalNextWeek: jest.fn(),
  proposalSelectTime: jest.fn(),
  proposalRetrySlots: jest.fn(),
  sendProposal: jest.fn(),
});

describe("WorkAgenda", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra as solicitações e dispara approve ao tocar em Aprovar", async () => {
    const acoes = criarAcoes();
    await comTema(
      <WorkAgenda
        state={criarEstado({ requests: [solicitacao] })}
        actions={acoes}
      />,
    );

    expect(screen.getByText("Solicitações")).toBeTruthy();
    expect(screen.getByText("Ana Souza")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Aprovar pedido de Ana Souza" }),
    );

    expect(acoes.approve).toHaveBeenCalledWith(solicitacao);
  }, 15000);

  it("mostra o vazio da agenda quando não há horários marcados", async () => {
    await comTema(<WorkAgenda state={criarEstado()} actions={criarAcoes()} />);

    expect(screen.getByText("Agenda do dia")).toBeTruthy();
    expect(screen.getByText("Nenhum horário marcado neste dia.")).toBeTruthy();
  });

  it("navega para solicitações de outros dias ao tocar no atalho", async () => {
    const acoes = criarAcoes();
    await comTema(
      <WorkAgenda
        state={criarEstado({ otherDaysRequests: 2 })}
        actions={acoes}
      />,
    );

    expect(screen.getByText("+2 solicitações em outros dias")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "2 solicitações em outros dias. Ir para a próxima",
      }),
    );

    expect(acoes.showNextRequest).toHaveBeenCalledTimes(1);
  });
});
