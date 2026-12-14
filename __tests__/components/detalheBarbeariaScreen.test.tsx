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
const mockUseDetalheBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useDetalheBarbeariaViewModel", () => ({
  useDetalheBarbeariaViewModel: () => mockUseDetalheBarbeariaViewModel(),
}));

// jest.mock da ViewModel da barra de abas.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "inicio", tabs: ["inicio", "agenda", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import DetalheBarbearia from "@/view/barbearia/[id]";
import { formatPrice } from "@/view/components/format";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { Barbershop } from "@/model/entities/barbershop";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";
import type { BarbershopDetail } from "@/usecase/iBarbershopUseCases";
import type {
  DenunciaState,
  DetalheBarbeariaActions,
  DetalheBarbeariaState,
} from "@/viewmodel/useDetalheBarbeariaViewModel";
import type { SancaoActions, SancaoState } from "@/viewmodel/useSancaoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const BARBEARIA: Barbershop = {
  id: "shop1",
  name: "Studio X",
  address: "Rua Central, 100",
  phone: "86999990000",
  avatarUrl: null,
};

const SERVICO: Service = {
  id: "s1",
  barbershopId: "shop1",
  name: "Corte",
  description: "Corte na tesoura",
  durationMinutes: 30,
  price: 40,
  imageUrl: null,
};

const PROFISSIONAL: Professional = {
  id: "p1",
  barbershopId: "shop1",
  name: "Ana",
  email: "ana@studio.com",
  phone: "86999998888",
  specialty: "Corte",
  avatarUrl: null,
};

const FOTO: PortfolioPhoto = {
  id: "f1",
  professionalId: "p1",
  professionalName: "Ana",
  barbershopId: "shop1",
  imageUrl: "https://exemplo.com/corte.jpg",
  caption: "Corte",
  serviceId: null,
  serviceName: null,
  featured: true,
  createdAt: new Date(2024, 0, 1),
};

const criarDetalhe = (over: Partial<BarbershopDetail> = {}): BarbershopDetail => ({
  barbershop: BARBEARIA,
  services: [SERVICO],
  professionals: [PROFISSIONAL],
  hoursToday: { dayOfWeek: 1, openTime: "09:00", closeTime: "20:00" },
  openNow: true,
  ...over,
});

const relatorioFechado = (): DenunciaState => ({
  open: false,
  reasons: [],
  reason: null,
  reasonError: null,
  showDescription: false,
  description: "",
  descriptionError: null,
  descriptionMaxLength: 300,
  sending: false,
});

const sancaoFechada = (): SancaoState => ({
  target: null,
  options: [],
  action: null,
  guidelines: [],
  guideline: null,
  guidelineError: null,
  message: "",
  messageError: null,
  messageMaxLength: 300,
  sending: false,
});

const sancaoAcoes = (): SancaoActions => ({
  open: jest.fn(),
  selectAction: jest.fn(),
  selectGuideline: jest.fn(),
  setMessage: jest.fn(),
  dismiss: jest.fn(),
  confirm: jest.fn(),
});

const criarEstado = (over: Partial<DetalheBarbeariaState> = {}): DetalheBarbeariaState => ({
  status: "content",
  detail: criarDetalhe(),
  tab: "servicos",
  photos: [],
  selectedProfessional: null,
  errorMessage: null,
  headerAction: null,
  report: relatorioFechado(),
  sanction: sancaoFechada(),
  message: null,
  moderationNotice: null,
  ...over,
});

const criarAcoes = (): DetalheBarbeariaActions => ({
  setTab: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
  openBarber: jest.fn(),
  selectProfessional: jest.fn(),
  clearProfessional: jest.fn(),
  book: jest.fn(),
  openPhoto: jest.fn(),
  openAllPhotos: jest.fn(),
  openMap: jest.fn(),
  pressHeaderAction: jest.fn(),
  selectReportReason: jest.fn(),
  setReportDescription: jest.fn(),
  dismissReport: jest.fn(),
  submitReport: jest.fn(),
  sanction: sancaoAcoes(),
  dismissMessage: jest.fn(),
});

describe("DetalheBarbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta ao tocar em Voltar", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "loading", detail: null }),
      acoes,
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByLabelText("Carregando barbearia")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({
        status: "error",
        detail: null,
        errorMessage: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem detalhe carregado só mostra o Voltar", async () => {
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "content", detail: null }),
      criarAcoes(),
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
    expect(screen.queryByText("Trabalhos da equipe")).toBeNull();
  });

  it("no caminho feliz mostra os dados, agenda um serviço e abre a denúncia", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ headerAction: "report" }),
      acoes,
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByRole("header", { name: "Studio X" })).toBeTruthy();
    expect(screen.getByText("Rua Central, 100")).toBeTruthy();
    expect(screen.getByText("09:00 às 20:00")).toBeTruthy();
    expect(screen.getByText("A equipe ainda não publicou trabalhos.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: `Agendar Corte, ${formatPrice(40)}` }));
    expect(acoes.book).toHaveBeenCalledWith("s1");

    await fireEvent.press(screen.getByRole("button", { name: "Denunciar barbearia" }));
    expect(acoes.pressHeaderAction).toHaveBeenCalledTimes(1);
  });

  it("lista os profissionais e permite escolher e abrir o perfil", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([criarEstado({ tab: "profissionais" }), acoes]);

    await comTema(<DetalheBarbearia />);

    await fireEvent.press(screen.getByRole("button", { name: "Ana, Corte" }));
    expect(acoes.openBarber).toHaveBeenCalledWith(PROFISSIONAL);

    await fireEvent.press(screen.getByRole("button", { name: "Escolher Ana para o agendamento" }));
    expect(acoes.selectProfessional).toHaveBeenCalledWith(PROFISSIONAL);
  });

  it("troca a aba de Serviços para Profissionais", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<DetalheBarbearia />);

    await fireEvent.press(screen.getByRole("radio", { name: "Profissionais" }));
    expect(acoes.setTab).toHaveBeenCalledWith("profissionais");
  });

  it("mostra o estado vazio de serviços", async () => {
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ detail: criarDetalhe({ services: [] }) }),
      criarAcoes(),
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByText("Esta barbearia ainda não cadastrou serviços.")).toBeTruthy();
  });

  it("mostra o estado vazio de profissionais", async () => {
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ tab: "profissionais", detail: criarDetalhe({ professionals: [] }) }),
      criarAcoes(),
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByText("Nenhum profissional vinculado ainda.")).toBeTruthy();
  });

  it("abre uma foto da equipe e o Ver todos os trabalhos", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([criarEstado({ photos: [FOTO] }), acoes]);

    await comTema(<DetalheBarbearia />);

    await fireEvent.press(screen.getByRole("button", { name: "Corte, por Ana" }));
    expect(acoes.openPhoto).toHaveBeenCalledWith(FOTO);

    await fireEvent.press(screen.getByRole("button", { name: "Ver todos os trabalhos da equipe" }));
    expect(acoes.openAllPhotos).toHaveBeenCalledTimes(1);
  });

  it("mostra a faixa do profissional escolhido e permite trocar", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({ selectedProfessional: PROFISSIONAL }),
      acoes,
    ]);

    await comTema(<DetalheBarbearia />);

    await fireEvent.press(screen.getByRole("button", { name: "Trocar profissional" }));
    expect(acoes.clearProfessional).toHaveBeenCalledTimes(1);
  });

  it("no modo moderador oferece a ação Moderar e mostra o aviso de moderação", async () => {
    const acoes = criarAcoes();
    mockUseDetalheBarbeariaViewModel.mockReturnValue([
      criarEstado({
        headerAction: "moderate",
        moderationNotice: { status: "pendente", reason: null, description: undefined },
      }),
      acoes,
    ]);

    await comTema(<DetalheBarbearia />);

    expect(screen.getByRole("summary", { name: /Barbearia em análise/ })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Moderar barbearia" }));
    expect(acoes.pressHeaderAction).toHaveBeenCalledTimes(1);
  });
});
