// jest.mock de "expo-image": nenhuma imagem real precisa carregar para o teste.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "@react-native-vector-icons/material-design-icons": ícones da barra de abas vazios.
jest.mock("@react-native-vector-icons/material-design-icons", () => ({
  __esModule: true,
  MaterialDesignIcons: () => null,
}));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes.
jest.mock("react-native-safe-area-context", () => {
  const react = require("react");
  const NativeView = require("react-native").View;
  return {
    SafeAreaView: ({ children, ...props }: { children?: unknown }) =>
      react.createElement(NativeView, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// jest.mock da ViewModel da tela: o teste controla o estado e observa as ações.
const mockUseMinhaAgendaViewModel = jest.fn();
jest.mock("@/viewmodel/useMinhaAgendaViewModel", () => ({
  useMinhaAgendaViewModel: () => mockUseMinhaAgendaViewModel(),
}));

// jest.mock da ViewModel da barra de abas.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "agenda", tabs: ["inicio", "agenda", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import MinhaAgenda from "@/view/(tabs)/agenda";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { AgendaActions, AgendaState } from "@/viewmodel/useAgendaViewModel";
import type {
  MinhaAgendaActions,
  MinhaAgendaState,
} from "@/viewmodel/useMinhaAgendaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const agendaVazia = (over: Partial<AgendaState> = {}): AgendaState => ({
  status: "content",
  showProfessional: true,
  week: [],
  canGoToPreviousWeek: false,
  date: "2026-06-15",
  closed: false,
  requests: [],
  otherDaysRequests: 0,
  day: [],
  loadedAt: Date.now(),
  details: null,
  confirming: null,
  proposal: null,
  rejection: null,
  actingId: null,
  actionMessage: null,
  detailsMessage: null,
  errorMessage: null,
  ...over,
});

const agendaAcoes = (): AgendaActions => ({
  selectDate: jest.fn(),
  previousWeek: jest.fn(),
  nextWeek: jest.fn(),
  retry: jest.fn(),
  dismissMessage: jest.fn(),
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

const criarEstado = (over: Partial<MinhaAgendaState> = {}): MinhaAgendaState => ({
  workplacesStatus: "content",
  workplaces: [{ barbershopId: "b1", name: "Studio X" }],
  selectedBarbershopId: "b1",
  workplacesError: null,
  agenda: agendaVazia(),
  ...over,
});

const criarAcoes = (): MinhaAgendaActions => ({
  ...agendaAcoes(),
  selectBarbershop: jest.fn(),
  retryWorkplaces: jest.fn(),
  openBlocks: jest.fn(),
});

describe("MinhaAgenda", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento das barbearias", async () => {
    mockUseMinhaAgendaViewModel.mockReturnValue([
      criarEstado({ workplacesStatus: "loading", workplaces: [], selectedBarbershopId: null }),
      criarAcoes(),
    ]);

    await comTema(<MinhaAgenda />);

    expect(screen.getByRole("header", { name: "Agenda e solicitações" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando suas barbearias")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseMinhaAgendaViewModel.mockReturnValue([
      criarEstado({
        workplacesStatus: "error",
        workplaces: [],
        selectedBarbershopId: null,
        workplacesError: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<MinhaAgenda />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retryWorkplaces).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz mostra a agenda e abre as folgas e bloqueios", async () => {
    const acoes = criarAcoes();
    mockUseMinhaAgendaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<MinhaAgenda />);

    expect(screen.getByLabelText("Barbearia: Studio X")).toBeTruthy();
    expect(screen.getByText("Nenhuma solicitação neste dia.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Folgas e bloqueios" }));
    expect(acoes.openBlocks).toHaveBeenCalledTimes(1);
  });
});
