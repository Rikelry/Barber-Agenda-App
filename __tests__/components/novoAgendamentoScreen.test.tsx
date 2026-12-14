// jest.mock de "expo-image": a foto da barbearia (Thumbnail) não precisa carregar imagem real
// para o teste validar textos e toques.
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

// jest.mock da ViewModel da tela: o teste controla o status/slots e observa as ações.
const mockUseNovoAgendamentoViewModel = jest.fn();
jest.mock("@/viewmodel/useNovoAgendamentoViewModel", () => ({
  useNovoAgendamentoViewModel: () => mockUseNovoAgendamentoViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Barbershop } from "@/model/entities/barbershop";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";
import NovoAgendamento from "@/view/agendamento/novo";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  NovoAgendamentoActions,
  NovoAgendamentoState,
} from "@/viewmodel/useNovoAgendamentoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const barbearia: Barbershop = {
  id: "b1",
  name: "Barbearia do Lucas",
  address: "Rua A, 100",
  phone: "(86) 99999-9999",
  avatarUrl: null,
};

const servico: Service = {
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes: 30,
  price: 50,
  imageUrl: null,
};

const profissional: Professional = {
  id: "p1",
  barbershopId: "b1",
  name: "Lucas Silva",
  email: "lucas@exemplo.com",
  phone: "(86) 98888-8888",
  specialty: "Barbeiro",
  avatarUrl: null,
};

const semana = Array.from({ length: 7 }, (_, i) => {
  const date = new Date(2026, 0, 5 + i);
  return {
    iso: `2026-01-${String(5 + i).padStart(2, "0")}`,
    date,
    selected: i === 0,
    today: i === 0,
    disabled: false,
  };
});

const criarEstado = (over: Partial<NovoAgendamentoState> = {}): NovoAgendamentoState => ({
  status: "content",
  step: "escolha",
  rescheduling: null,
  barbershop: barbearia,
  service: servico,
  professionals: [profissional],
  professionalId: "p1",
  date: "2026-01-05",
  week: semana,
  canGoToPreviousWeek: false,
  slots: [],
  slotsStatus: "idle",
  time: null,
  endTime: null,
  saving: false,
  fieldErrors: {},
  errorMessage: null,
  ...over,
});

const criarAcoes = (): NovoAgendamentoActions => ({
  selectProfessional: jest.fn(),
  selectDate: jest.fn(),
  previousWeek: jest.fn(),
  nextWeek: jest.fn(),
  selectTime: jest.fn(),
  review: jest.fn(),
  editChoice: jest.fn(),
  confirm: jest.fn(),
  openAppointments: jest.fn(),
  goHome: jest.fn(),
  retry: jest.fn(),
  retrySlots: jest.fn(),
  goBack: jest.fn(),
});

describe("NovoAgendamento", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento enquanto busca os dados", async () => {
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ status: "loading", barbershop: null, service: null }),
      criarAcoes(),
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByLabelText("Carregando agendamento")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({
        status: "error",
        barbershop: null,
        service: null,
        errorMessage: "Esse serviço não está mais disponível.",
      }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
    expect(screen.getByText("Esse serviço não está mais disponível.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("no passo de escolha seleciona profissional, dia e horário e revisa", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ slots: ["09:00", "10:00"], slotsStatus: "content", time: "09:00" }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByRole("header", { name: "Com quem?" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Quando?" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Lucas Silva, Barbeiro" }));
    await fireEvent.press(screen.getByRole("button", { name: "segunda, 5 de janeiro, hoje" }));
    await fireEvent.press(screen.getByRole("button", { name: "10:00, disponível" }));
    await fireEvent.press(screen.getByRole("button", { name: "Revisar agendamento" }));

    expect(acoes.selectProfessional).toHaveBeenCalledWith("p1");
    expect(acoes.selectDate).toHaveBeenCalledWith("2026-01-05");
    expect(acoes.selectTime).toHaveBeenCalledWith("10:00");
    expect(acoes.review).toHaveBeenCalledTimes(1);
  });

  it("mostra o estado vazio quando não há horários livres", async () => {
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ slotsStatus: "empty" }),
      criarAcoes(),
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByText("Nenhum horário livre nesse dia")).toBeTruthy();
  });

  it("pede para escolher o profissional antes de mostrar horários", async () => {
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ slotsStatus: "idle" }),
      criarAcoes(),
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByText("Escolha o profissional para ver os horários.")).toBeTruthy();
  });

  it("mostra o erro dos horários com tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ slotsStatus: "error" }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByText("Não foi possível carregar os horários.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retrySlots).toHaveBeenCalledTimes(1);
  });

  it("na revisão confirma o pedido", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ step: "revisao", slotsStatus: "content", time: "09:00", endTime: "09:30" }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByRole("header", { name: "Revisar" })).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Solicitar horário" }));

    expect(acoes.confirm).toHaveBeenCalledTimes(1);
  });

  it("na revisão mostra o envio em andamento e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ step: "revisao", slotsStatus: "content", time: "09:00", endTime: "09:30", saving: true }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    const botao = screen.getByRole("button", { name: "Enviando..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.confirm).not.toHaveBeenCalled();
  });

  it("no sucesso leva aos agendamentos e ao início", async () => {
    const acoes = criarAcoes();
    mockUseNovoAgendamentoViewModel.mockReturnValue([
      criarEstado({ step: "sucesso", slotsStatus: "content", time: "09:00", endTime: "09:30" }),
      acoes,
    ]);

    await comTema(<NovoAgendamento />);

    expect(screen.getByRole("header", { name: "Pedido enviado" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Ver meus agendamentos" }));
    await fireEvent.press(screen.getByRole("button", { name: "Voltar ao início" }));

    expect(acoes.openAppointments).toHaveBeenCalledTimes(1);
    expect(acoes.goHome).toHaveBeenCalledTimes(1);
  });
});
