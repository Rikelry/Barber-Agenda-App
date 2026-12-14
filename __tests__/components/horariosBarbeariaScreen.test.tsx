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
const mockUseHorariosBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useHorariosBarbeariaViewModel", () => ({
  useHorariosBarbeariaViewModel: () => mockUseHorariosBarbeariaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import HorariosBarbearia from "@/view/minhas-barbearias/[id]/horarios";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { DayHours } from "@/usecase/iOwnerUseCases";
import type {
  HorariosBarbeariaActions,
  HorariosBarbeariaState,
} from "@/viewmodel/useHorariosBarbeariaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const SEMANA: DayHours[] = [
  { dayOfWeek: 0, open: false, openTime: "", closeTime: "" },
  { dayOfWeek: 1, open: true, openTime: "09:00", closeTime: "18:00" },
  { dayOfWeek: 2, open: false, openTime: "", closeTime: "" },
  { dayOfWeek: 3, open: false, openTime: "", closeTime: "" },
  { dayOfWeek: 4, open: false, openTime: "", closeTime: "" },
  { dayOfWeek: 5, open: false, openTime: "", closeTime: "" },
  { dayOfWeek: 6, open: false, openTime: "", closeTime: "" },
];

const criarEstado = (over: Partial<HorariosBarbeariaState> = {}): HorariosBarbeariaState => ({
  status: "content",
  week: SEMANA,
  savedOpenDays: [0, 1],
  dayErrors: {},
  saving: false,
  successMessage: null,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): HorariosBarbeariaActions => ({
  setOpen: jest.fn(),
  setTime: jest.fn(),
  save: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
});

describe("HorariosBarbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseHorariosBarbeariaViewModel.mockReturnValue([criarEstado({ status: "loading" }), acoes]);

    await comTema(<HorariosBarbearia />);

    expect(screen.getByRole("header", { name: "Horário de funcionamento" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando horários")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseHorariosBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<HorariosBarbearia />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz mostra os dias, edita um horário e salva", async () => {
    const acoes = criarAcoes();
    mockUseHorariosBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<HorariosBarbearia />);

    expect(screen.getByText("Domingo")).toBeTruthy();
    expect(screen.getByText("Segunda-feira")).toBeTruthy();
    expect(screen.getByLabelText("Segunda-feira aberto")).toBeTruthy();
    expect(screen.getAllByText("Fechado o dia todo").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Por enquanto o servidor não apaga um dia já salvo: este dia continua aberto com o horário anterior.",
      ),
    ).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Abertura de Segunda-feira"), "0930");
    expect(acoes.setTime).toHaveBeenCalledWith(1, "openTime", "0930");

    await fireEvent.press(screen.getByRole("button", { name: "Salvar Horários" }));
    expect(acoes.save).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro de um dia e as mensagens de erro e sucesso", async () => {
    mockUseHorariosBarbeariaViewModel.mockReturnValue([
      criarEstado({
        dayErrors: { "1": "Horário inválido" },
        errorMessage: "Não foi possível salvar.",
        successMessage: "Horários salvos.",
      }),
      criarAcoes(),
    ]);

    await comTema(<HorariosBarbearia />);

    expect(screen.getByText("Horário inválido")).toBeTruthy();
    expect(screen.getByText("Não foi possível salvar.")).toBeTruthy();
    expect(screen.getByText("Horários salvos.")).toBeTruthy();
  });

  it("enquanto salva mostra Salvando e desabilita o botão", async () => {
    mockUseHorariosBarbeariaViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<HorariosBarbearia />);

    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
  });
});
