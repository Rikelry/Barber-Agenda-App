// jest.mock de "expo-image": nenhuma imagem real precisa carregar (PhotoPicker).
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
const mockUseEditarBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useEditarBarbeariaViewModel", () => ({
  useEditarBarbeariaViewModel: () => mockUseEditarBarbeariaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import EditarBarbearia from "@/view/minhas-barbearias/[id]/index";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { BarbershopForm } from "@/usecase/iOwnerUseCases";
import type {
  EditarBarbeariaActions,
  EditarBarbeariaState,
} from "@/viewmodel/useEditarBarbeariaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const FORM: BarbershopForm = {
  name: "Studio X",
  phone: "(11) 98765-4321",
  cep: "01311-000",
  street: "Av. Paulista",
  number: "1000",
  complement: "Sala 402",
  neighborhood: "Bela Vista",
  city: "São Paulo",
  state: "SP",
};

const criarEstado = (over: Partial<EditarBarbeariaState> = {}): EditarBarbeariaState => ({
  status: "content",
  form: FORM,
  fieldErrors: {},
  logoUri: null,
  saving: false,
  successMessage: null,
  errorMessage: null,
  barbershopNameMaxLength: 20,
  moderation: null,
  readOnly: false,
  ...over,
});

const criarAcoes = (): EditarBarbeariaActions => ({
  setField: jest.fn(),
  pickLogo: jest.fn(),
  save: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
});

describe("EditarBarbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseEditarBarbeariaViewModel.mockReturnValue([criarEstado({ status: "loading" }), acoes]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByRole("header", { name: "Editar barbearia" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando barbearia")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseEditarBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("no caminho feliz edita os dados e salva", async () => {
    const acoes = criarAcoes();
    mockUseEditarBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByLabelText("Nome da barbearia")).toBeTruthy();
    expect(screen.getByLabelText("Cidade")).toBeTruthy();
    expect(screen.getByLabelText("Estado")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Nome da barbearia"), "Studio Y");
    expect(acoes.setField).toHaveBeenCalledWith("name", "Studio Y");

    await fireEvent.press(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(acoes.save).toHaveBeenCalledTimes(1);
  });

  it("enquanto salva mostra Salvando e desabilita o botão", async () => {
    mockUseEditarBarbeariaViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
  });

  it("mostra o aviso de moderação e as mensagens", async () => {
    mockUseEditarBarbeariaViewModel.mockReturnValue([
      criarEstado({
        moderation: { status: "pendente", reason: null },
        successMessage: "Alterações salvas.",
      }),
      criarAcoes(),
    ]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByRole("summary", { name: /Barbearia em análise/ })).toBeTruthy();
    expect(screen.getByText("Alterações salvas.")).toBeTruthy();
  });

  it("barbearia banida esconde o botão de salvar e mostra o motivo", async () => {
    const acoes = criarAcoes();
    mockUseEditarBarbeariaViewModel.mockReturnValue([
      criarEstado({
        moderation: { status: "banida", reason: "Conteúdo impróprio" },
        readOnly: true,
        errorMessage: "Não é possível salvar.",
      }),
      acoes,
    ]);

    await comTema(<EditarBarbearia />);

    expect(screen.getByRole("summary", { name: /Barbearia banida/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Salvar alterações" })).toBeNull();
    expect(screen.getByText("Não é possível salvar.")).toBeTruthy();
  });
});
