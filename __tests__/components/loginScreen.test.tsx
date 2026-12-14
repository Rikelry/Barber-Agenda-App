// jest.mock de "expo-image": isola o módulo nativo de imagem (foto de fundo e ícone do Google)
// para o teste validar textos e toques sem render/carregar imagens.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones do app viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolvemos
// insets fixos e um SafeAreaView simples para o layout montar.
jest.mock("react-native-safe-area-context", () => {
  const react = require("react");
  const NativeView = require("react-native").View;
  return {
    SafeAreaView: ({ children, ...props }: { children?: unknown }) =>
      react.createElement(NativeView, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// jest.mock da ViewModel da tela: o teste controla o estado e observa as ações da tela de login.
const mockUseLoginViewModel = jest.fn();
jest.mock("@/viewmodel/useLoginViewModel", () => ({
  useLoginViewModel: () => mockUseLoginViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import Login from "@/view/(auth)/login";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { LoginActions, LoginState } from "@/viewmodel/useLoginViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarEstado = (over: Partial<LoginState> = {}): LoginState => ({
  mode: "recolhido",
  form: { email: "", password: "" },
  fieldErrors: {},
  loading: false,
  googleLoading: false,
  errorMessage: null,
  adding: false,
  ...over,
});

const criarAcoes = (): LoginActions => ({
  expand: jest.fn(),
  collapse: jest.fn(),
  openEmail: jest.fn(),
  back: jest.fn(),
  dismissError: jest.fn(),
  setField: jest.fn(),
  submit: jest.fn(),
  loginWithGoogle: jest.fn(),
  goRecoverPassword: jest.fn(),
  goRegister: jest.fn(),
  cancelAdd: jest.fn(),
});

describe("Login", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("no estado recolhido mostra só o botão Entrar e expande ao toque", async () => {
    const acoes = criarAcoes();
    mockUseLoginViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Login />);

    await fireEvent.press(screen.getByRole("button", { name: "Entrar" }));

    expect(acoes.expand).toHaveBeenCalledTimes(1);
  });

  it("mostra as opções de entrada e dispara Google e e-mail", async () => {
    const acoes = criarAcoes();
    mockUseLoginViewModel.mockReturnValue([criarEstado({ mode: "inicio" }), acoes]);

    await comTema(<Login />);

    expect(screen.getByRole("header", { name: "Bem-vindo ao Barber Agenda" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Continuar com Google" }));
    await fireEvent.press(screen.getByRole("button", { name: "Entrar com e-mail" }));

    expect(acoes.loginWithGoogle).toHaveBeenCalledTimes(1);
    expect(acoes.openEmail).toHaveBeenCalledTimes(1);
  });

  it("no formulário de e-mail envia o login e leva para criar conta", async () => {
    const acoes = criarAcoes();
    mockUseLoginViewModel.mockReturnValue([criarEstado({ mode: "email" }), acoes]);

    await comTema(<Login />);

    expect(screen.getByLabelText("E-mail")).toBeTruthy();
    expect(screen.getByLabelText("Senha")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Entrar" }));
    await fireEvent.press(screen.getByRole("link", { name: "Criar conta" }));

    expect(acoes.submit).toHaveBeenCalledTimes(1);
    expect(acoes.goRegister).toHaveBeenCalledTimes(1);
  });

  it("enquanto o Google conecta mostra o rótulo e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseLoginViewModel.mockReturnValue([criarEstado({ mode: "inicio", googleLoading: true }), acoes]);

    await comTema(<Login />);

    const botao = screen.getByRole("button", { name: "Conectando..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.loginWithGoogle).not.toHaveBeenCalled();
  });

  it("mostra o erro geral no aviso da tela", async () => {
    mockUseLoginViewModel.mockReturnValue([
      criarEstado({ errorMessage: "E-mail ou senha inválidos." }),
      criarAcoes(),
    ]);

    await comTema(<Login />);

    expect(screen.getByText("E-mail ou senha inválidos.")).toBeTruthy();
  });
});
