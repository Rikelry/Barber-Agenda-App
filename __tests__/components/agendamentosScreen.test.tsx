// jest.mock de "expo-image": os selos laterais não precisam carregar imagem real.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "@react-native-vector-icons/material-design-icons": troca os ícones nativos da
// barra de abas por um componente vazio para não carregar fontes.
jest.mock("@react-native-vector-icons/material-design-icons", () => ({
  __esModule: true,
  MaterialDesignIcons: () => null,
}));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolvemos
// insets fixos e um SafeAreaView simples para a tela montar.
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
const mockUseAgendamentosViewModel = jest.fn();
jest.mock("@/viewmodel/useAgendamentosViewModel", () => ({
  useAgendamentosViewModel: () => mockUseAgendamentosViewModel(),
}));

// jest.mock da ViewModel da barra de abas para o teste controlar as abas visíveis e a navegação.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "agendas", tabs: ["inicio", "agendas", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Appointment } from "@/model/entities/appointment";
import Agendamentos from "@/view/(tabs)/agendamentos";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  AgendamentosActions,
  AgendamentosState,
} from "@/viewmodel/useAgendamentosViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const agendamento = (over: Partial<Appointment> = {}): Appointment => ({
  id: "a1",
  barbershopId: "b1",
  barbershopName: "Barbearia do Lucas",
  professionalId: "p1",
  professionalName: "Ana Souza",
  serviceId: "s1",
  serviceName: "Corte",
  durationMinutes: 30,
  startsAt: new Date(2026, 0, 6, 15, 0),
  endsAt: new Date(2026, 0, 6, 15, 30),
  status: "confirmed",
  ...over,
});

const criarEstado = (over: Partial<AgendamentosState> = {}): AgendamentosState => ({
  status: "content",
  tab: "proximos",
  appointments: { upcoming: [agendamento()], history: [] },
  confirmingCancelId: null,
  cancellingId: null,
  answeringId: null,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): AgendamentosActions => ({
  setTab: jest.fn(),
  retry: jest.fn(),
  reschedule: jest.fn(),
  askCancel: jest.fn(),
  dismissCancel: jest.fn(),
  confirmCancel: jest.fn(),
  findBarbershop: jest.fn(),
  acceptProposal: jest.fn(),
  rejectProposal: jest.fn(),
});

describe("Agendamentos", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento dos agendamentos", async () => {
    mockUseAgendamentosViewModel.mockReturnValue([criarEstado({ status: "loading" }), criarAcoes()]);

    await comTema(<Agendamentos />);

    expect(screen.getByRole("header", { name: "Meus agendamentos" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando agendamentos")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem próximos mostra o vazio e a busca de barbearia", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ appointments: { upcoming: [], history: [] } }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    expect(screen.getByText("Nenhum agendamento marcado")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Encontrar uma barbearia" }));
    expect(acoes.findBarbershop).toHaveBeenCalledTimes(1);
  });

  it("no histórico vazio troca de aba e mostra o aviso", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ tab: "historico", appointments: { upcoming: [], history: [] } }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    expect(screen.getByText("Nada no histórico ainda")).toBeTruthy();

    await fireEvent.press(screen.getByRole("radio", { name: "Próximos" }));
    expect(acoes.setTab).toHaveBeenCalledWith("proximos");
  });

  it("no caminho feliz reagenda e pede o cancelamento do agendamento", async () => {
    const acoes = criarAcoes();
    const item = agendamento();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ appointments: { upcoming: [item], history: [] } }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    await fireEvent.press(screen.getByRole("button", { name: "Reagendar" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Cancelar agendamento na Barbearia do Lucas" }),
    );

    expect(acoes.reschedule).toHaveBeenCalledWith(item);
    expect(acoes.askCancel).toHaveBeenCalledWith("a1");
  });

  it("abre a confirmação de cancelamento", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ confirmingCancelId: "a1" }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    expect(screen.getByText("Cancelar este agendamento?")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Sim, cancelar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(acoes.confirmCancel).toHaveBeenCalledTimes(1);
    expect(acoes.dismissCancel).toHaveBeenCalledTimes(1);
  });

  it("enquanto cancela mostra o rótulo e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ confirmingCancelId: "a1", cancellingId: "a1" }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    const botao = screen.getByRole("button", { name: "Cancelando..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.confirmCancel).not.toHaveBeenCalled();
  });

  it("mostra a sugestão de outro horário e responde", async () => {
    const acoes = criarAcoes();
    const comProposta = agendamento({
      status: "awaiting_client",
      proposal: { startsAt: new Date(2026, 0, 7, 10, 0), endsAt: new Date(2026, 0, 7, 10, 30) },
    });
    mockUseAgendamentosViewModel.mockReturnValue([
      criarEstado({ appointments: { upcoming: [comProposta], history: [] } }),
      acoes,
    ]);

    await comTema(<Agendamentos />);

    expect(screen.getByText("Ana Souza sugeriu outro horário")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Recusar o horário sugerido e cancelar o pedido" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: /Aceitar/ }));

    expect(acoes.rejectProposal).toHaveBeenCalledWith(comProposta);
    expect(acoes.acceptProposal).toHaveBeenCalledWith(comProposta);
  });

  it("mostra o convite para agendar outro quando há próximos", async () => {
    const acoes = criarAcoes();
    mockUseAgendamentosViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Agendamentos />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Quer agendar outro? Encontre uma barbearia" }),
    );

    expect(acoes.findBarbershop).toHaveBeenCalledTimes(1);
  });

  it("navega pelas abas", async () => {
    mockUseAgendamentosViewModel.mockReturnValue([criarEstado(), criarAcoes()]);

    await comTema(<Agendamentos />);

    await fireEvent.press(screen.getByRole("tab", { name: "Perfil" }));

    expect(mockNavigate).toHaveBeenCalledWith("perfil");
  });
});
