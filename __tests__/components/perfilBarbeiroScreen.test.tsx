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
const mockUsePerfilBarbeiroViewModel = jest.fn();
jest.mock("@/viewmodel/usePerfilBarbeiroViewModel", () => ({
  usePerfilBarbeiroViewModel: () => mockUsePerfilBarbeiroViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import PerfilBarbeiro from "@/view/barbeiro/[id]";
import { formatDuration, formatPrice } from "@/view/components/format";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { Barbershop } from "@/model/entities/barbershop";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";
import type { BarberProfile } from "@/usecase/iBarbershopUseCases";
import type {
  PerfilBarbeiroActions,
  PerfilBarbeiroState,
} from "@/viewmodel/usePerfilBarbeiroViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const PROFISSIONAL: Professional = {
  id: "p1",
  barbershopId: "shop1",
  name: "Ana Souza",
  email: "ana@studio.com",
  phone: "86999998888",
  specialty: "Corte",
  avatarUrl: null,
};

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

const FOTO: PortfolioPhoto = {
  id: "f1",
  professionalId: "p1",
  professionalName: "Ana Souza",
  barbershopId: "shop1",
  imageUrl: "https://exemplo.com/corte.jpg",
  caption: "Corte",
  serviceId: null,
  serviceName: null,
  featured: true,
  createdAt: new Date(2024, 0, 1),
};

const criarPerfil = (over: Partial<BarberProfile> = {}): BarberProfile => ({
  professional: PROFISSIONAL,
  barbershop: BARBEARIA,
  services: [SERVICO],
  ...over,
});

const criarEstado = (over: Partial<PerfilBarbeiroState> = {}): PerfilBarbeiroState => ({
  status: "content",
  profile: criarPerfil(),
  photos: [],
  errorMessage: null,
  ...over,
});

const criarAcoes = (): PerfilBarbeiroActions => ({
  retry: jest.fn(),
  openBarbershop: jest.fn(),
  openPhoto: jest.fn(),
  goBack: jest.fn(),
});

describe("PerfilBarbeiro", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta ao tocar em Voltar", async () => {
    const acoes = criarAcoes();
    mockUsePerfilBarbeiroViewModel.mockReturnValue([
      criarEstado({ status: "loading", profile: null }),
      acoes,
    ]);

    await comTema(<PerfilBarbeiro />);

    expect(screen.getByRole("header", { name: "Barbeiro" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando perfil do barbeiro")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUsePerfilBarbeiroViewModel.mockReturnValue([
      criarEstado({
        status: "error",
        profile: null,
        errorMessage: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<PerfilBarbeiro />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz mostra os dados e abre a barbearia", async () => {
    const acoes = criarAcoes();
    mockUsePerfilBarbeiroViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<PerfilBarbeiro />);

    expect(screen.getByRole("header", { name: "Ana Souza" })).toBeTruthy();
    // A especialidade aparece no selo e no nome do serviço listado.
    expect(screen.getAllByText("Corte")).toHaveLength(2);
    expect(screen.getByText("Contato: (86) 99999-8888")).toBeTruthy();
    expect(screen.getByLabelText(`Corte, ${formatDuration(30)}, ${formatPrice(40)}`)).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Agendar com Ana" }));
    expect(acoes.openBarbershop).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Studio X, Rua Central, 100" }));
    expect(acoes.openBarbershop).toHaveBeenCalledTimes(2);
  });

  it("mostra o portfólio e abre uma foto", async () => {
    const acoes = criarAcoes();
    mockUsePerfilBarbeiroViewModel.mockReturnValue([criarEstado({ photos: [FOTO] }), acoes]);

    await comTema(<PerfilBarbeiro />);

    expect(screen.getByRole("header", { name: "Portfólio · 1 foto" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Foto: Corte" }));
    expect(acoes.openPhoto).toHaveBeenCalledWith("f1");
  });

  it("mostra o estado vazio de serviços", async () => {
    mockUsePerfilBarbeiroViewModel.mockReturnValue([
      criarEstado({ profile: criarPerfil({ services: [] }) }),
      criarAcoes(),
    ]);

    await comTema(<PerfilBarbeiro />);

    expect(screen.getByText("A barbearia ainda não cadastrou serviços.")).toBeTruthy();
  });

  it("usa Barbeiro quando não há especialidade", async () => {
    mockUsePerfilBarbeiroViewModel.mockReturnValue([
      criarEstado({ profile: criarPerfil({ professional: { ...PROFISSIONAL, specialty: null } }) }),
      criarAcoes(),
    ]);

    await comTema(<PerfilBarbeiro />);

    // O título "Barbeiro" e o selo com o valor padrão da especialidade.
    expect(screen.getAllByText("Barbeiro")).toHaveLength(2);
  });
});
