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
const mockUseGestaoViewModel = jest.fn();
jest.mock("@/viewmodel/useGestaoViewModel", () => ({
  useGestaoViewModel: () => mockUseGestaoViewModel(),
}));

// jest.mock da ViewModel da barra de abas.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "gestao", tabs: ["inicio", "agendas", "gestao", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Barbershop } from "@/model/entities/barbershop";
import Gestao from "@/view/(tabs)/gestao";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { AgendaActions, AgendaState } from "@/viewmodel/useAgendaViewModel";
import type { GestaoActions, GestaoState } from "@/viewmodel/useGestaoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const BARBEARIA: Barbershop = {
  id: "b1",
  name: "Studio X",
  address: "Rua A, 1",
  phone: "111",
  avatarUrl: null,
};

const agendaVazia = (over: Partial<AgendaState> = {}): AgendaState => ({
  status: "content",
  showProfessional: false,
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

const criarEstado = (over: Partial<GestaoState> = {}): GestaoState => ({
  barbershopsStatus: "content",
  barbershops: [BARBEARIA],
  selectedBarbershopId: "b1",
  barbershopsError: null,
  agenda: agendaVazia(),
  moderation: null,
  ...over,
});

const criarAcoes = (): GestaoActions => ({
  ...agendaAcoes(),
  selectBarbershop: jest.fn(),
  retryBarbershops: jest.fn(),
  createBarbershop: jest.fn(),
  editSelectedBarbershop: jest.fn(),
});

describe("Gestao", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento da barbearia", async () => {
    mockUseGestaoViewModel.mockReturnValue([
      criarEstado({ barbershopsStatus: "loading", barbershops: [], selectedBarbershopId: null }),
      criarAcoes(),
    ]);

    await comTema(<Gestao />);

    expect(screen.getByRole("header", { name: "Agenda e solicitações" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando sua barbearia")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseGestaoViewModel.mockReturnValue([
      criarEstado({
        barbershopsStatus: "error",
        barbershops: [],
        selectedBarbershopId: null,
        barbershopsError: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<Gestao />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retryBarbershops).toHaveBeenCalledTimes(1);
  });

  it("sem barbearia convida a cadastrar a primeira", async () => {
    const acoes = criarAcoes();
    mockUseGestaoViewModel.mockReturnValue([
      criarEstado({ barbershopsStatus: "empty", barbershops: [], selectedBarbershopId: null }),
      acoes,
    ]);

    await comTema(<Gestao />);

    expect(screen.getByText("Você ainda não tem barbearia")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Cadastrar minha barbearia" }));
    expect(acoes.createBarbershop).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz mostra a agenda vazia do dia", async () => {
    mockUseGestaoViewModel.mockReturnValue([criarEstado(), criarAcoes()]);

    await comTema(<Gestao />);

    expect(screen.getByLabelText("Barbearia: Studio X")).toBeTruthy();
    expect(screen.getByText("Nenhuma solicitação neste dia.")).toBeTruthy();
    expect(screen.getByText("Nenhum horário marcado neste dia.")).toBeTruthy();
  });

  it("com aviso de moderação mostra o aviso e abre a edição", async () => {
    const acoes = criarAcoes();
    mockUseGestaoViewModel.mockReturnValue([
      criarEstado({ moderation: { status: "pendente", reason: null } }),
      acoes,
    ]);

    await comTema(<Gestao />);

    expect(screen.getByText("Barbearia em análise")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Editar barbearia" }));
    expect(acoes.editSelectedBarbershop).toHaveBeenCalledTimes(1);
  });
});
