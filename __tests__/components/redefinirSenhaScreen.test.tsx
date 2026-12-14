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
const mockUseRedefinirSenhaViewModel = jest.fn();
jest.mock("@/viewmodel/useRedefinirSenhaViewModel", () => ({
  useRedefinirSenhaViewModel: () => mockUseRedefinirSenhaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import RedefinirSenha from "@/view/(auth)/redefinir-senha";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  RedefinirSenhaActions,
  RedefinirSenhaState,
} from "@/viewmodel/useRedefinirSenhaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarEstado = (over: Partial<RedefinirSenhaState> = {}): RedefinirSenhaState => ({
  form: { newPassword: "", confirmPassword: "" },
  fieldErrors: {},
  loading: false,
  done: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): RedefinirSenhaActions => ({
  setField: jest.fn(),
  submit: jest.fn(),
  goLogin: jest.fn(),
});

describe("RedefinirSenha", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("digita as senhas e envia", async () => {
    const acoes = criarAcoes();
    mockUseRedefinirSenhaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<RedefinirSenha />);

    expect(screen.getByRole("header", { name: "Redefinir senha" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Defina sua nova senha" })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Nova senha"), "senha1234");
    expect(acoes.setField).toHaveBeenCalledWith("newPassword", "senha1234");

    await fireEvent.changeText(screen.getByLabelText("Confirmar nova senha"), "senha1234");
    expect(acoes.setField).toHaveBeenCalledWith("confirmPassword", "senha1234");

    await fireEvent.press(screen.getByRole("button", { name: "Redefinir" }));
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("volta ao login pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseRedefinirSenhaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<RedefinirSenha />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goLogin).toHaveBeenCalledTimes(1);
  });

  it("enquanto redefine mostra Redefinindo e desabilita o botão", async () => {
    mockUseRedefinirSenhaViewModel.mockReturnValue([criarEstado({ loading: true }), criarAcoes()]);

    await comTema(<RedefinirSenha />);

    expect(screen.getByRole("button", { name: "Redefinindo..." })).toBeDisabled();
  });

  it("mostra os erros de campo", async () => {
    mockUseRedefinirSenhaViewModel.mockReturnValue([
      criarEstado({
        fieldErrors: { newPassword: "Use pelo menos 8 caracteres" },
        errorMessage: "Erro inesperado. Tente de novo.",
      }),
      criarAcoes(),
    ]);

    await comTema(<RedefinirSenha />);

    expect(screen.getByText("Use pelo menos 8 caracteres")).toBeTruthy();
    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();
  });

  it("mostra a confirmação quando a senha é redefinida", async () => {
    const acoes = criarAcoes();
    mockUseRedefinirSenhaViewModel.mockReturnValue([criarEstado({ done: true }), acoes]);

    await comTema(<RedefinirSenha />);

    expect(screen.getByRole("header", { name: "Senha redefinida" })).toBeTruthy();
    expect(screen.getByText("Sua senha foi trocada. Entre com a nova senha para continuar.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Entrar com a nova senha" }));
    expect(acoes.goLogin).toHaveBeenCalledTimes(1);
  });
});
