// jest.mock de "expo-image": nenhuma imagem real precisa carregar para o teste (Avatar).
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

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
const mockUseBarbeirosViewModel = jest.fn();
jest.mock("@/viewmodel/useBarbeirosViewModel", () => ({
  useBarbeirosViewModel: () => mockUseBarbeirosViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Barbershop } from "@/model/entities/barbershop";
import type { Professional } from "@/model/entities/professional";
import type { BarberSummary } from "@/usecase/iBarbershopUseCases";
import Barbeiros from "@/view/barbeiros";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  BarbeirosActions,
  BarbeirosState,
} from "@/viewmodel/useBarbeirosViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const BARBEARIA: Barbershop = {
  id: "b1",
  name: "Studio X",
  address: "Rua A, 1",
  phone: "111",
  avatarUrl: null,
};

const PROFISSIONAL: Professional = {
  id: "p1",
  barbershopId: "b1",
  name: "Ana",
  email: "ana@x.com",
  phone: "222",
  specialty: "Corte",
  avatarUrl: null,
};

const RESUMO: BarberSummary = { professional: PROFISSIONAL, barbershop: BARBEARIA };

const criarEstado = (over: Partial<BarbeirosState> = {}): BarbeirosState => ({
  status: "content",
  search: "",
  barbers: [RESUMO],
  errorMessage: null,
  ...over,
});

const criarAcoes = (): BarbeirosActions => ({
  setSearch: jest.fn(),
  retry: jest.fn(),
  openBarber: jest.fn(),
});

describe("Barbeiros", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento dos barbeiros", async () => {
    mockUseBarbeirosViewModel.mockReturnValue([
      criarEstado({ status: "loading", barbers: [] }),
      criarAcoes(),
    ]);

    await comTema(<Barbeiros />);

    expect(screen.getByLabelText("Carregando barbeiros")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseBarbeirosViewModel.mockReturnValue([
      criarEstado({ status: "error", barbers: [], errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Barbeiros />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem busca e sem barbeiros mostra o aviso de vazio", async () => {
    mockUseBarbeirosViewModel.mockReturnValue([
      criarEstado({ status: "empty", search: "", barbers: [] }),
      criarAcoes(),
    ]);

    await comTema(<Barbeiros />);

    expect(screen.getByText("Nenhum barbeiro cadastrado")).toBeTruthy();
  });

  it("com busca e sem resultados pede para tentar outro termo", async () => {
    mockUseBarbeirosViewModel.mockReturnValue([
      criarEstado({ status: "empty", search: "joao", barbers: [] }),
      criarAcoes(),
    ]);

    await comTema(<Barbeiros />);

    expect(screen.getByText("Nenhum barbeiro encontrado")).toBeTruthy();
    expect(screen.getByText("Tente outro nome ou especialidade.")).toBeTruthy();
  });

  it("no caminho feliz lista o barbeiro e abre o perfil no toque", async () => {
    const acoes = criarAcoes();
    mockUseBarbeirosViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Barbeiros />);

    const card = screen.getByLabelText("Ana, Corte, na Studio X");
    expect(card).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Corte")).toBeTruthy();
    expect(screen.getByText("Studio X")).toBeTruthy();

    await fireEvent.press(card);
    expect(acoes.openBarber).toHaveBeenCalledWith(RESUMO);
  });

  it("sem especialidade usa 'Barbeiro' como rótulo", async () => {
    const semEspecialidade: BarberSummary = {
      professional: { ...PROFISSIONAL, specialty: null },
      barbershop: BARBEARIA,
    };
    mockUseBarbeirosViewModel.mockReturnValue([
      criarEstado({ barbers: [semEspecialidade] }),
      criarAcoes(),
    ]);

    await comTema(<Barbeiros />);

    expect(screen.getByLabelText("Ana, Barbeiro, na Studio X")).toBeTruthy();
  });

  it("digitar na busca dispara setSearch", async () => {
    const acoes = criarAcoes();
    mockUseBarbeirosViewModel.mockReturnValue([criarEstado({ search: "jo" }), acoes]);

    await comTema(<Barbeiros />);

    await fireEvent.changeText(screen.getByLabelText("Buscar barbeiros"), "joao");
    expect(acoes.setSearch).toHaveBeenCalledWith("joao");
  });

  it("com texto na busca, limpar dispara setSearch vazio", async () => {
    const acoes = criarAcoes();
    mockUseBarbeirosViewModel.mockReturnValue([criarEstado({ search: "joao" }), acoes]);

    await comTema(<Barbeiros />);

    await fireEvent.press(screen.getByRole("button", { name: "Limpar busca" }));
    expect(acoes.setSearch).toHaveBeenCalledWith("");
  });
});
