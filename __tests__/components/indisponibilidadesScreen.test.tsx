// jest.mock de "expo-image": nenhuma imagem real precisa carregar para o teste.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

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

// jest.mock da ViewModel da tela: o teste controla a aba/estado e observa as ações.
const mockUseIndisponibilidadesViewModel = jest.fn();
jest.mock("@/viewmodel/useIndisponibilidadesViewModel", () => ({
  useIndisponibilidadesViewModel: () => mockUseIndisponibilidadesViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Unavailability } from "@/model/entities/unavailability";
import Indisponibilidades from "@/view/indisponibilidades";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  IProfessionalUseCases,
  RecurringBlock,
} from "@/usecase/iProfessionalUseCases";
import type {
  IndisponibilidadesActions,
  IndisponibilidadesState,
} from "@/viewmodel/useIndisponibilidadesViewModel";

type MyBlocks = ReturnType<IProfessionalUseCases["listMyBlocks"]> extends Promise<infer T> ? T : never;

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const recorrente: RecurringBlock = {
  key: "k1",
  ids: ["x1"],
  days: [1, 2, 3, 4, 5],
  startTime: "12:00",
  endTime: "13:00",
  reason: "Almoço",
};

const pontual: Unavailability = {
  id: "u1",
  startsAt: new Date(2026, 0, 6, 9, 0),
  endsAt: new Date(2026, 0, 6, 10, 0),
  reason: "Exame médico",
};

const vazio: MyBlocks = { recurring: [], oneOff: [] };

const criarEstado = (over: Partial<IndisponibilidadesState> = {}): IndisponibilidadesState => ({
  status: "content",
  tab: "recorrente",
  days: [1, 2, 3, 4, 5],
  date: "2026-06-15",
  startTime: "12:00",
  endTime: "13:00",
  reason: "",
  fieldErrors: {},
  blocks: vazio,
  confirmingRemove: null,
  saving: false,
  successMessage: null,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): IndisponibilidadesActions => ({
  setTab: jest.fn(),
  toggleDay: jest.fn(),
  setDate: jest.fn(),
  setStartTime: jest.fn(),
  setEndTime: jest.fn(),
  setReason: jest.fn(),
  add: jest.fn(),
  askRemove: jest.fn(),
  dismissRemove: jest.fn(),
  removeRecurring: jest.fn(),
  removeOneOff: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
});

describe("Indisponibilidades", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento dos bloqueios", async () => {
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ status: "loading" }),
      criarAcoes(),
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByRole("header", { name: "Indisponibilidades" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando bloqueios")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz marca um dia e adiciona o bloqueio recorrente", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByRole("header", { name: "Adicionar Bloqueio Recorrente" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Sáb" }));
    await fireEvent.changeText(screen.getByLabelText("Motivo (opcional)"), "Almoço");
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar Bloqueio" }));

    expect(acoes.toggleDay).toHaveBeenCalledWith(6);
    expect(acoes.setReason).toHaveBeenCalledWith("Almoço");
    expect(acoes.add).toHaveBeenCalledTimes(1);
  });

  it("enquanto salva mostra o rótulo e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([criarEstado({ saving: true }), acoes]);

    await comTema(<Indisponibilidades />);

    const botao = screen.getByRole("button", { name: "Salvando..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.add).not.toHaveBeenCalled();
  });

  it("mostra a mensagem de sucesso e de erro do formulário", async () => {
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ successMessage: "Bloqueio adicionado.", errorMessage: "Horário inválido." }),
      criarAcoes(),
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByText("Bloqueio adicionado.")).toBeTruthy();
    expect(screen.getByText("Horário inválido.")).toBeTruthy();
  });

  it("sem bloqueios mostra o aviso de vazio", async () => {
    mockUseIndisponibilidadesViewModel.mockReturnValue([criarEstado(), criarAcoes()]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByText("Nenhum bloqueio ativo.")).toBeTruthy();
  });

  it("na aba pontual troca o tipo e navega na semana", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ tab: "pontual" }),
      acoes,
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByRole("header", { name: "Adicionar Bloqueio Pontual" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("radio", { name: "Recorrente" }));
    await fireEvent.press(screen.getByRole("button", { name: "Próxima semana" }));

    expect(acoes.setTab).toHaveBeenCalledWith("recorrente");
    expect(acoes.setDate).toHaveBeenCalled();
  });

  it("lista o bloqueio recorrente e pede para remover", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ blocks: { recurring: [recorrente], oneOff: [] } }),
      acoes,
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByText("Almoço")).toBeTruthy();
    expect(screen.getByText("Seg a Sex • 12:00 - 13:00")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Remover Almoço" }));

    expect(acoes.askRemove).toHaveBeenCalledWith("r:k1");
  });

  it("confirma a remoção do bloqueio recorrente", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({
        blocks: { recurring: [recorrente], oneOff: [] },
        confirmingRemove: "r:k1",
      }),
      acoes,
    ]);

    await comTema(<Indisponibilidades />);

    await fireEvent.press(screen.getByRole("button", { name: "Remover" }));

    expect(acoes.removeRecurring).toHaveBeenCalledWith(recorrente);
  });

  it("lista o bloqueio pontual e pede para remover", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([
      criarEstado({ blocks: { recurring: [], oneOff: [pontual] } }),
      acoes,
    ]);

    await comTema(<Indisponibilidades />);

    expect(screen.getByText("Exame médico (Pontual)")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Remover Exame médico" }));

    expect(acoes.askRemove).toHaveBeenCalledWith("p:u1");
  });

  it("volta ao tocar em Voltar no cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseIndisponibilidadesViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Indisponibilidades />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });
});
