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
const mockUseMeuTrabalhoViewModel = jest.fn();
jest.mock("@/viewmodel/useMeuTrabalhoViewModel", () => ({
  useMeuTrabalhoViewModel: () => mockUseMeuTrabalhoViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import MeuTrabalho from "@/view/meu-trabalho";
import { formatPrice } from "@/view/components/format";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { Barbershop } from "@/model/entities/barbershop";
import type { Service } from "@/model/entities/service";
import type { User } from "@/model/entities/user";
import type { Workplace } from "@/usecase/iProfessionalUseCases";
import type {
  MeuTrabalhoActions,
  MeuTrabalhoState,
} from "@/viewmodel/useMeuTrabalhoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const USUARIO: User = {
  id: "u1",
  name: "Ana Souza",
  phone: "86999998888",
  email: "ana@studio.com",
  avatarUrl: null,
  memberSince: new Date(2023, 4, 10),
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

const SEMANA: Workplace["week"] = [
  { dayOfWeek: 0, hours: null },
  { dayOfWeek: 1, hours: { openTime: "09:00", closeTime: "18:00" } },
  { dayOfWeek: 2, hours: { openTime: "09:00", closeTime: "18:00" } },
  { dayOfWeek: 3, hours: null },
  { dayOfWeek: 4, hours: null },
  { dayOfWeek: 5, hours: null },
  { dayOfWeek: 6, hours: null },
];

const criarLocal = (over: Partial<Workplace> = {}): Workplace => ({
  barbershop: BARBEARIA,
  specialty: "Corte",
  week: SEMANA,
  services: [SERVICO],
  ...over,
});

const criarEstado = (over: Partial<MeuTrabalhoState> = {}): MeuTrabalhoState => ({
  status: "content",
  user: USUARIO,
  workplace: criarLocal(),
  today: 1,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): MeuTrabalhoActions => ({
  retry: jest.fn(),
  goBack: jest.fn(),
});

describe("MeuTrabalho", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta ao tocar em Voltar", async () => {
    const acoes = criarAcoes();
    mockUseMeuTrabalhoViewModel.mockReturnValue([
      criarEstado({ status: "loading", workplace: null }),
      acoes,
    ]);

    await comTema(<MeuTrabalho />);

    expect(screen.getByRole("header", { name: "Meu perfil profissional" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando seu local de trabalho")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseMeuTrabalhoViewModel.mockReturnValue([
      criarEstado({
        status: "error",
        workplace: null,
        errorMessage: "Erro inesperado. Tente de novo.",
      }),
      acoes,
    ]);

    await comTema(<MeuTrabalho />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("trata como erro quando não há local de trabalho", async () => {
    mockUseMeuTrabalhoViewModel.mockReturnValue([
      criarEstado({ status: "content", workplace: null }),
      criarAcoes(),
    ]);

    await comTema(<MeuTrabalho />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
  });

  it("no caminho feliz mostra o local, o horário e os serviços", async () => {
    mockUseMeuTrabalhoViewModel.mockReturnValue([criarEstado(), criarAcoes()]);

    await comTema(<MeuTrabalho />);

    expect(screen.getByText("Ana Souza")).toBeTruthy();
    // A especialidade aparece no selo e no nome do serviço listado.
    expect(screen.getAllByText("Corte")).toHaveLength(2);

    expect(screen.getByRole("header", { name: "Onde atendo" })).toBeTruthy();
    expect(screen.getByText("Studio X")).toBeTruthy();
    expect(screen.getByText("Rua Central, 100")).toBeTruthy();
    expect(screen.getByText("(86) 99999-0000")).toBeTruthy();

    expect(screen.getByRole("header", { name: "Horário de funcionamento" })).toBeTruthy();
    expect(screen.getByLabelText("Segunda-feira, hoje: 09:00 às 18:00")).toBeTruthy();
    expect(screen.getByLabelText("Domingo: fechado")).toBeTruthy();

    expect(screen.getByRole("header", { name: "Serviços da barbearia" })).toBeTruthy();
    expect(screen.getByText("30 min")).toBeTruthy();
    expect(screen.getByText(formatPrice(40))).toBeTruthy();
  });

  it("usa o texto padrão quando não há especialidade", async () => {
    mockUseMeuTrabalhoViewModel.mockReturnValue([
      criarEstado({ workplace: criarLocal({ specialty: null }) }),
      criarAcoes(),
    ]);

    await comTema(<MeuTrabalho />);

    expect(screen.getByText("Especialidade não informada")).toBeTruthy();
  });

  it("não mostra a seção de serviços quando não há nenhum", async () => {
    mockUseMeuTrabalhoViewModel.mockReturnValue([
      criarEstado({ workplace: criarLocal({ services: [] }) }),
      criarAcoes(),
    ]);

    await comTema(<MeuTrabalho />);

    expect(screen.queryByRole("header", { name: "Serviços da barbearia" })).toBeNull();
  });
});
