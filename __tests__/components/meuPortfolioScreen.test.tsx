// jest.mock de "expo-image": nenhuma imagem real precisa carregar (PortfolioGrid/Thumbnail).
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
const mockUseMeuPortfolioViewModel = jest.fn();
jest.mock("@/viewmodel/useMeuPortfolioViewModel", () => ({
  useMeuPortfolioViewModel: () => mockUseMeuPortfolioViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import MeuPortfolio from "@/view/portfolio/index";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  MeuPortfolioActions,
  MeuPortfolioState,
} from "@/viewmodel/useMeuPortfolioViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarFoto = (over: Partial<PortfolioPhoto> = {}): PortfolioPhoto => ({
  id: "f1",
  professionalId: "p1",
  professionalName: "Ana",
  barbershopId: "b1",
  imageUrl: "https://x/f1.jpg",
  caption: "Corte",
  serviceId: null,
  serviceName: "Corte",
  featured: false,
  createdAt: new Date(2024, 0, 1),
  ...over,
});

const criarEstado = (over: Partial<MeuPortfolioState> = {}): MeuPortfolioState => ({
  status: "content",
  photos: [],
  errorMessage: null,
  ...over,
});

const criarAcoes = (): MeuPortfolioActions => ({
  retry: jest.fn(),
  add: jest.fn(),
  open: jest.fn(),
  goBack: jest.fn(),
});

describe("MeuPortfolio", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseMeuPortfolioViewModel.mockReturnValue([criarEstado({ status: "loading" }), acoes]);

    await comTema(<MeuPortfolio />);

    expect(screen.getByRole("header", { name: "Meu portfólio" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando seu portfólio")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseMeuPortfolioViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<MeuPortfolio />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem fotos mostra a dica e o convite para adicionar", async () => {
    const acoes = criarAcoes();
    mockUseMeuPortfolioViewModel.mockReturnValue([criarEstado({ photos: [] }), acoes]);

    await comTema(<MeuPortfolio />);

    expect(screen.getByText("Mostre seus cortes: os clientes veem as fotos no seu perfil.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Adicionar foto ao portfólio" }));
    expect(acoes.add).toHaveBeenCalledTimes(1);
  });

  it("com fotos mostra o resumo e abre uma foto", async () => {
    const acoes = criarAcoes();
    const foto = criarFoto({ featured: true });
    mockUseMeuPortfolioViewModel.mockReturnValue([
      criarEstado({ photos: [foto, criarFoto({ id: "f2", caption: "Barba" })] }),
      acoes,
    ]);

    await comTema(<MeuPortfolio />);

    expect(screen.getByText("2 fotos · 1 nas Inspirações do Início.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Foto: Corte" }));
    expect(acoes.open).toHaveBeenCalledWith(foto);
  });

  it("com uma foto usa o singular", async () => {
    mockUseMeuPortfolioViewModel.mockReturnValue([criarEstado({ photos: [criarFoto()] }), criarAcoes()]);

    await comTema(<MeuPortfolio />);

    expect(screen.getByText("1 foto · 0 nas Inspirações do Início.")).toBeTruthy();
  });
});
