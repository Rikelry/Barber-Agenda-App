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
const mockUseServicosBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useServicosBarbeariaViewModel", () => ({
  useServicosBarbeariaViewModel: () => mockUseServicosBarbeariaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Service } from "@/model/entities/service";
import ServicosBarbearia from "@/view/minhas-barbearias/[id]/servicos";
import { formatDuration, formatPrice } from "@/view/components/format";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { ServiceForm } from "@/usecase/iOwnerUseCases";
import type {
  ServicosBarbeariaActions,
  ServicosBarbeariaState,
} from "@/viewmodel/useServicosBarbeariaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const SERVICO: Service = {
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: "Corte simples",
  durationMinutes: 45,
  price: 40,
  imageUrl: null,
};

const FORM: ServiceForm = { name: "", description: "", durationMinutes: "", price: "" };

const criarEstado = (over: Partial<ServicosBarbeariaState> = {}): ServicosBarbeariaState => ({
  status: "content",
  services: [],
  editing: null,
  form: FORM,
  fieldErrors: {},
  photoUri: null,
  saving: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): ServicosBarbeariaActions => ({
  openNew: jest.fn(),
  openEdit: jest.fn(),
  closeForm: jest.fn(),
  setField: jest.fn(),
  pickPhoto: jest.fn(),
  submit: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
});

describe("ServicosBarbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseServicosBarbeariaViewModel.mockReturnValue([criarEstado({ status: "loading" }), acoes]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByRole("header", { name: "Serviços" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando serviços")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseServicosBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem serviços mostra a dica e abre o formulário novo pelo FAB", async () => {
    const acoes = criarAcoes();
    mockUseServicosBarbeariaViewModel.mockReturnValue([criarEstado({ services: [] }), acoes]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByText("Nenhum serviço cadastrado. Toque no + para adicionar.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Adicionar serviço" }));
    expect(acoes.openNew).toHaveBeenCalledTimes(1);
  });

  it("com serviços lista preço, duração e abre a edição", async () => {
    const acoes = criarAcoes();
    mockUseServicosBarbeariaViewModel.mockReturnValue([criarEstado({ services: [SERVICO] }), acoes]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByText("Corte")).toBeTruthy();
    expect(screen.getByText("Corte simples")).toBeTruthy();
    expect(screen.getByText(formatDuration(45))).toBeTruthy();
    expect(screen.getByText(formatPrice(40))).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Editar Corte" }));
    expect(acoes.openEdit).toHaveBeenCalledWith(SERVICO);
  });

  it("no formulário novo preenche e salva", async () => {
    const acoes = criarAcoes();
    mockUseServicosBarbeariaViewModel.mockReturnValue([criarEstado({ editing: "novo" }), acoes]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByRole("header", { name: "Adicionar Novo Serviço" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Adicionar serviço" })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Nome do serviço"), "Barba");
    expect(acoes.setField).toHaveBeenCalledWith("name", "Barba");

    await fireEvent.press(screen.getByRole("button", { name: "Fazer upload de foto do serviço" }));
    expect(acoes.pickPhoto).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Salvar Serviço" }));
    expect(acoes.submit).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Fechar formulário" }));
    expect(acoes.closeForm).toHaveBeenCalledTimes(1);
  });

  it("no formulário de edição mostra o título de editar", async () => {
    mockUseServicosBarbeariaViewModel.mockReturnValue([
      criarEstado({
        services: [SERVICO],
        editing: "s1",
        form: { name: "Corte", description: "Corte simples", durationMinutes: "45", price: "40,00" },
        photoUri: "file://corte.png",
      }),
      criarAcoes(),
    ]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByRole("header", { name: "Editar Serviço" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Trocar foto do serviço" })).toBeTruthy();
  });

  it("enquanto salva mostra Salvando e exibe os erros", async () => {
    mockUseServicosBarbeariaViewModel.mockReturnValue([
      criarEstado({
        editing: "novo",
        saving: true,
        errorMessage: "Não foi possível salvar.",
        fieldErrors: { name: "Informe o nome" },
      }),
      criarAcoes(),
    ]);

    await comTema(<ServicosBarbearia />);

    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
    expect(screen.getByText("Não foi possível salvar.")).toBeTruthy();
    expect(screen.getByText("Informe o nome")).toBeTruthy();
  });
});
