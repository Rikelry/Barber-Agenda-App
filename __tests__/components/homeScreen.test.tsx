// jest.mock de "react-native-reanimated": isola o módulo de animação (worklets) para o teste rodar
// no ambiente Jest sem o runtime nativo (o carrossel de Inspirações usa reanimated).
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

// jest.mock de "expo-image": as fotos não precisam carregar de verdade; o cabeçalho chama
// Image.prefetch, então o mock expõe essa função.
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
// insets fixos para o cabeçalho e a barra de abas renderizarem.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// jest.mock da ViewModel da tela: o teste controla o estado e observa as ações.
const mockUseHomeViewModel = jest.fn();
jest.mock("@/viewmodel/useHomeViewModel", () => ({
  useHomeViewModel: () => mockUseHomeViewModel(),
}));

// jest.mock da ViewModel da barra de abas para o teste controlar as abas visíveis e a navegação.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "inicio", tabs: ["inicio", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Appointment } from "@/model/entities/appointment";
import type { BarbershopHighlight, InspirationCategoryCard } from "@/model/entities/highlight";
import type { User } from "@/model/entities/user";
import Home from "@/view/(tabs)/index";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { HomeActions, HomeState } from "@/viewmodel/useHomeViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const usuario: User = {
  id: "u1",
  name: "Lucas Silva",
  phone: "(86) 99999-9999",
  email: "lucas@exemplo.com",
  avatarUrl: null,
  memberSince: new Date(2025, 0, 1),
};

const proximo: Appointment = {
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
};

const destaque: BarbershopHighlight = {
  id: "b1",
  name: "Barbearia do Lucas",
  location: "Rua A, 100",
  rating: null,
  reviewCount: null,
  distanceKm: null,
  imageUrl: null,
  categories: ["cabelo"],
  isOpen: true,
};

const inspiracao: InspirationCategoryCard = {
  category: "cabelo",
  label: "Cabelo",
  description: "Cortes em alta",
  coverImageUrl: null,
  photoCount: 3,
};

const criarEstado = (over: Partial<HomeState> = {}): HomeState => ({
  status: "content",
  user: usuario,
  category: null,
  search: "",
  highlights: [destaque],
  nextAppointment: null,
  nextAppointmentImageUrl: null,
  inspirations: [],
  inspirationCategories: [],
  errorMessage: null,
  ...over,
});

const criarAcoes = (): HomeActions => ({
  selectCategory: jest.fn(),
  setSearch: jest.fn(),
  retry: jest.fn(),
  goProfile: jest.fn(),
  openHighlight: jest.fn(),
  openAppointments: jest.fn(),
  openInspiration: jest.fn(),
  openInspirationCategory: jest.fn(),
  openAllInspirations: jest.fn(),
});

describe("Home", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento do início", async () => {
    mockUseHomeViewModel.mockReturnValue([criarEstado({ status: "loading" }), criarAcoes()]);

    await comTema(<Home />);

    expect(screen.getByLabelText("Carregando o início")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Home />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem agendamento e sem barbearias mostra os avisos de vazio", async () => {
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ nextAppointment: null, highlights: [] }),
      criarAcoes(),
    ]);

    await comTema(<Home />);

    expect(screen.getByText("Nenhum horário marcado")).toBeTruthy();
    expect(screen.getByText("Nenhuma barbearia cadastrada ainda")).toBeTruthy();
  });

  it("no caminho feliz abre o perfil e a aba de agendamentos", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ nextAppointment: proximo }),
      acoes,
    ]);

    await comTema(<Home />);

    expect(screen.getByRole("header", { name: "Barber Agenda" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Abrir meu perfil" }));
    await fireEvent.press(screen.getByRole("button", { name: /Seu próximo agendamento/ }));

    expect(acoes.goProfile).toHaveBeenCalledTimes(1);
    expect(acoes.openAppointments).toHaveBeenCalledTimes(1);
  });

  it("filtra por categoria e abre a barbearia em destaque", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Home />);

    await fireEvent.press(screen.getByRole("button", { name: "Categoria Cabelo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Barbearia do Lucas, Rua A, 100" }));

    expect(acoes.selectCategory).toHaveBeenCalledWith("cabelo");
    expect(acoes.openHighlight).toHaveBeenCalledWith("b1");
  });

  it("pesquisa sem resultados oferece limpar e atualiza a busca", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ search: "xyz", highlights: [] }),
      acoes,
    ]);

    await comTema(<Home />);

    expect(screen.getByText('Nenhuma barbearia encontrada para "xyz"')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Buscar barbearias"), "barba");
    await fireEvent.press(screen.getByRole("button", { name: "Limpar pesquisa" }));

    expect(acoes.setSearch).toHaveBeenCalledWith("barba");
    expect(acoes.setSearch).toHaveBeenCalledWith("");
  });

  it("categoria sem resultados oferece ver todas", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ category: "cabelo", highlights: [] }),
      acoes,
    ]);

    await comTema(<Home />);

    expect(screen.getByText("Nenhuma barbearia com cabelo por enquanto")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Ver todas as categorias" }));

    expect(acoes.selectCategory).toHaveBeenCalledWith(null);
  });

  it("mostra as inspirações e abre todas", async () => {
    const acoes = criarAcoes();
    mockUseHomeViewModel.mockReturnValue([
      criarEstado({ inspirationCategories: [inspiracao] }),
      acoes,
    ]);

    await comTema(<Home />);

    expect(screen.getByRole("header", { name: "Inspirações" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Ver todas as inspirações" }));

    expect(acoes.openAllInspirations).toHaveBeenCalledTimes(1);
  });

  it("navega pelas abas", async () => {
    mockUseHomeViewModel.mockReturnValue([criarEstado(), criarAcoes()]);

    await comTema(<Home />);

    await fireEvent.press(screen.getByRole("tab", { name: "Perfil" }));

    expect(mockNavigate).toHaveBeenCalledWith("perfil");
  });
});
