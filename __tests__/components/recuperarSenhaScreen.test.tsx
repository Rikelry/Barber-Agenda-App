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
const mockUseRecuperarSenhaViewModel = jest.fn();
jest.mock("@/viewmodel/useRecuperarSenhaViewModel", () => ({
  useRecuperarSenhaViewModel: () => mockUseRecuperarSenhaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import RecuperarSenha from "@/view/(auth)/recuperar-senha";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  RecuperarSenhaActions,
  RecuperarSenhaState,
} from "@/viewmodel/useRecuperarSenhaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarEstado = (over: Partial<RecuperarSenhaState> = {}): RecuperarSenhaState => ({
  email: "",
  emailError: null,
  loading: false,
  sent: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): RecuperarSenhaActions => ({
  setEmail: jest.fn(),
  submit: jest.fn(),
  backToLogin: jest.fn(),
});

describe("RecuperarSenha", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("digita o e-mail e envia o link", async () => {
    const acoes = criarAcoes();
    mockUseRecuperarSenhaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<RecuperarSenha />);

    expect(screen.getByRole("header", { name: "Recuperar senha" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Esqueceu seus dados de acesso?" })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("E-mail"), "ana@studio.com");
    expect(acoes.setEmail).toHaveBeenCalledWith("ana@studio.com");

    await fireEvent.press(screen.getByRole("button", { name: "Enviar link" }));
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("volta ao login pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseRecuperarSenhaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<RecuperarSenha />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.backToLogin).toHaveBeenCalledTimes(1);
  });

  it("enquanto envia mostra Enviando e desabilita o botão", async () => {
    mockUseRecuperarSenhaViewModel.mockReturnValue([criarEstado({ loading: true }), criarAcoes()]);

    await comTema(<RecuperarSenha />);

    expect(screen.getByRole("button", { name: "Enviando..." })).toBeDisabled();
  });

  it("mostra os erros", async () => {
    mockUseRecuperarSenhaViewModel.mockReturnValue([
      criarEstado({ emailError: "Informe um e-mail válido", errorMessage: "Erro inesperado. Tente de novo." }),
      criarAcoes(),
    ]);

    await comTema(<RecuperarSenha />);

    expect(screen.getByText("Informe um e-mail válido")).toBeTruthy();
    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();
  });

  it("mostra a confirmação do envio do link", async () => {
    const acoes = criarAcoes();
    mockUseRecuperarSenhaViewModel.mockReturnValue([criarEstado({ email: "ana@studio.com", sent: true }), acoes]);

    await comTema(<RecuperarSenha />);

    expect(screen.getByRole("header", { name: "Verifique seu e-mail" })).toBeTruthy();
    expect(
      screen.getByText(
        "Se ana@studio.com estiver cadastrado, você vai receber um link para criar uma nova senha.",
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar para o login" }));
    expect(acoes.backToLogin).toHaveBeenCalledTimes(1);
  });
});
