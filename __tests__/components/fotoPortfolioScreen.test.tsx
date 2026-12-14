// jest.mock de "expo-image": nenhuma imagem real precisa carregar (Thumbnail).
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
const mockUseFotoPortfolioViewModel = jest.fn();
jest.mock("@/viewmodel/useFotoPortfolioViewModel", () => ({
  useFotoPortfolioViewModel: () => mockUseFotoPortfolioViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import FotoPortfolio from "@/view/portfolio/[id]";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  FotoPortfolioActions,
  FotoPortfolioState,
} from "@/viewmodel/useFotoPortfolioViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const FOTO: PortfolioPhoto = {
  id: "f1",
  professionalId: "p1",
  professionalName: "Ana",
  barbershopId: "b1",
  imageUrl: "https://x/f1.jpg",
  caption: "Degradê",
  serviceId: "s1",
  serviceName: "Corte",
  featured: false,
  createdAt: new Date(2024, 0, 1),
};

const criarEstado = (over: Partial<FotoPortfolioState> = {}): FotoPortfolioState => ({
  status: "content",
  photo: FOTO,
  mine: true,
  canRemove: true,
  canReport: false,
  confirmingRemove: false,
  removing: false,
  confirmingReport: false,
  reporting: false,
  reported: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): FotoPortfolioActions => ({
  retry: jest.fn(),
  askRemove: jest.fn(),
  dismissRemove: jest.fn(),
  confirmRemove: jest.fn(),
  askReport: jest.fn(),
  dismissReport: jest.fn(),
  confirmReport: jest.fn(),
  goBack: jest.fn(),
});

describe("FotoPortfolio", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ status: "loading", photo: null }),
      acoes,
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByRole("header", { name: "Foto" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando foto")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ status: "error", photo: null, errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("com conteúdo mas sem foto mostra o erro", async () => {
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ status: "content", photo: null }),
      criarAcoes(),
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
  });

  it("no caminho feliz mostra a foto e pede para excluir", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByRole("header", { name: "Degradê" })).toBeTruthy();
    expect(screen.getByText("Corte · por Ana")).toBeTruthy();
    expect(screen.getByLabelText("Degradê")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Excluir foto" }));
    expect(acoes.askRemove).toHaveBeenCalledTimes(1);
  });

  it("confirma a exclusão da própria foto", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([criarEstado({ confirmingRemove: true }), acoes]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByText("Excluir esta foto do portfólio?")).toBeTruthy();

    await fireEvent.press(screen.getAllByRole("button", { name: "Voltar" })[1]);
    expect(acoes.dismissRemove).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Sim, excluir" }));
    expect(acoes.confirmRemove).toHaveBeenCalledTimes(1);
  });

  it("enquanto exclui mostra Excluindo e desabilita", async () => {
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ confirmingRemove: true, removing: true }),
      criarAcoes(),
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByRole("button", { name: "Excluindo..." })).toBeDisabled();
  });

  it("foto de outra pessoa mostra a denúncia e a confirmação", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ mine: false, canRemove: false, canReport: true }),
      acoes,
    ]);

    await comTema(<FotoPortfolio />);

    await fireEvent.press(screen.getByRole("button", { name: "Denunciar esta foto" }));
    expect(acoes.askReport).toHaveBeenCalledTimes(1);
  });

  it("confirma a denúncia", async () => {
    const acoes = criarAcoes();
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ mine: false, canRemove: false, canReport: true, confirmingReport: true }),
      acoes,
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByText("Denunciar esta foto?")).toBeTruthy();

    await fireEvent.press(screen.getAllByRole("button", { name: "Voltar" })[1]);
    expect(acoes.dismissReport).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Denunciar" }));
    expect(acoes.confirmReport).toHaveBeenCalledTimes(1);
  });

  it("enquanto envia a denúncia mostra Enviando e desabilita", async () => {
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ mine: false, canRemove: false, canReport: true, confirmingReport: true, reporting: true }),
      criarAcoes(),
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByRole("button", { name: "Enviando..." })).toBeDisabled();
  });

  it("depois de denunciar mostra o agradecimento", async () => {
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ mine: false, canRemove: false, canReport: true, reported: true }),
      criarAcoes(),
    ]);

    await comTema(<FotoPortfolio />);

    expect(
      screen.getByText("Denúncia enviada. A equipe do Barber Agenda vai analisar esta foto. Obrigado por avisar."),
    ).toBeTruthy();
  });

  it("mostra o erro ao falhar a ação", async () => {
    mockUseFotoPortfolioViewModel.mockReturnValue([
      criarEstado({ errorMessage: "Não foi possível excluir." }),
      criarAcoes(),
    ]);

    await comTema(<FotoPortfolio />);

    expect(screen.getByText("Não foi possível excluir.")).toBeTruthy();
  });
});
