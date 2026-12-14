// jest.mock de "react-native-reanimated": isola o módulo de animação (worklets) para o teste rodar
// no ambiente Jest sem o runtime nativo (o barrel de "home" importa o carrossel de Inspirações).
jest.mock("react-native-reanimated", () => {
  const { Image, ScrollView, Text, View } = require("react-native");
  const Animated = { Image, ScrollView, Text, View };

  return {
    __esModule: true,
    default: Animated,
    Animated,
    Extrapolation: { CLAMP: "clamp", EXTEND: "extend", IDENTITY: "identity" },
    interpolate: (value: number) => value,
    useAnimatedStyle: <T,>(factory: () => T) => factory(),
    useAnimatedScrollHandler: <T,>(handler: T) => handler,
    useReducedMotion: () => false,
    useSharedValue: <T,>(value: T) => ({ value }),
  };
});

// jest.mock de "expo-image": nenhuma imagem real precisa carregar para o teste.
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
const mockUseInspiracoesViewModel = jest.fn();
jest.mock("@/viewmodel/useInspiracoesViewModel", () => ({
  useInspiracoesViewModel: () => mockUseInspiracoesViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import Inspiracoes from "@/view/inspiracoes";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { InspirationGalleryItem } from "@/model/entities/highlight";
import type {
  InspiracoesActions,
  InspiracoesState,
} from "@/viewmodel/useInspiracoesViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const FOTO: InspirationGalleryItem = {
  id: "f1",
  imageUrl: "https://exemplo.com/corte.jpg",
  caption: "Corte",
  serviceName: null,
  professionalName: "Ana",
  barbershopId: "shop1",
  professionalId: "p1",
  categories: ["cabelo"],
  source: "portfolio",
};

const criarEstado = (over: Partial<InspiracoesState> = {}): InspiracoesState => ({
  status: "content",
  title: "Inspirações",
  subtitle: "Cortes, barbas e serviços feitos pelos profissionais das barbearias.",
  category: null,
  showCategoryFilter: true,
  photos: [FOTO],
  errorMessage: null,
  ...over,
});

const criarAcoes = (): InspiracoesActions => ({
  selectCategory: jest.fn(),
  retry: jest.fn(),
  open: jest.fn(),
  goBack: jest.fn(),
});

describe("Inspiracoes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta ao tocar em Voltar", async () => {
    const acoes = criarAcoes();
    mockUseInspiracoesViewModel.mockReturnValue([
      criarEstado({ status: "loading", photos: [] }),
      acoes,
    ]);

    await comTema(<Inspiracoes />);

    expect(screen.getByRole("header", { name: "Inspirações" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando as inspirações")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseInspiracoesViewModel.mockReturnValue([
      criarEstado({
        status: "error",
        photos: [],
        errorMessage: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<Inspiracoes />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("mostra o vazio sem categoria", async () => {
    mockUseInspiracoesViewModel.mockReturnValue([
      criarEstado({ status: "empty", photos: [] }),
      criarAcoes(),
    ]);

    await comTema(<Inspiracoes />);

    expect(screen.getByText("Nenhuma inspiração ainda")).toBeTruthy();
    expect(
      screen.getByText("Quando os profissionais destacarem cortes do portfólio, eles aparecem aqui."),
    ).toBeTruthy();
  });

  it("mostra o vazio específico da categoria escolhida", async () => {
    mockUseInspiracoesViewModel.mockReturnValue([
      criarEstado({ status: "empty", category: "cabelo", title: "Inspirações · Cabelo", photos: [] }),
      criarAcoes(),
    ]);

    await comTema(<Inspiracoes />);

    expect(screen.getByRole("header", { name: "Inspirações · Cabelo" })).toBeTruthy();
    expect(screen.getByText("Nenhuma imagem de cabelo ainda")).toBeTruthy();
  });

  it("no caminho feliz mostra a galeria, filtra e abre a foto", async () => {
    const acoes = criarAcoes();
    mockUseInspiracoesViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Inspiracoes />);

    expect(
      screen.getByText("Cortes, barbas e serviços feitos pelos profissionais das barbearias."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Categoria Cabelo" }));
    expect(acoes.selectCategory).toHaveBeenCalledWith("cabelo");

    await fireEvent.press(screen.getByRole("button", { name: "Foto: Corte" }));
    expect(acoes.open).toHaveBeenCalledWith(FOTO);
  });

  it("sem o filtro mostra o título dos trabalhos da equipe", async () => {
    mockUseInspiracoesViewModel.mockReturnValue([
      criarEstado({ showCategoryFilter: false, title: "Trabalhos da equipe" }),
      criarAcoes(),
    ]);

    await comTema(<Inspiracoes />);

    expect(screen.getByRole("header", { name: "Trabalhos da equipe" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Todas as categorias" })).toBeNull();
  });
});
