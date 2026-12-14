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
const mockUseCompletarCadastroViewModel = jest.fn();
jest.mock("@/viewmodel/useCompletarCadastroViewModel", () => ({
  useCompletarCadastroViewModel: () => mockUseCompletarCadastroViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import CompletarCadastro from "@/view/(auth)/completar-cadastro";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  CompletarCadastroActions,
  CompletarCadastroState,
} from "@/viewmodel/useCompletarCadastroViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarEstado = (over: Partial<CompletarCadastroState> = {}): CompletarCadastroState => ({
  firstName: "Ana",
  accountType: "cliente",
  phone: "",
  phoneError: null,
  saving: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): CompletarCadastroActions => ({
  setAccountType: jest.fn(),
  setPhone: jest.fn(),
  submit: jest.fn(),
  useAnotherAccount: jest.fn(),
});

describe("CompletarCadastro", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o formulário e escolhe o tipo de conta", async () => {
    const acoes = criarAcoes();
    mockUseCompletarCadastroViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<CompletarCadastro />);

    expect(screen.getByRole("header", { name: "Complete seu cadastro" })).toBeTruthy();
    expect(screen.getByText("Olá, Ana! Falta pouco para começar.")).toBeTruthy();
    expect(screen.getByRole("header", { name: "Como você vai usar o app?" })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("radio", { name: "Quero agendar. Encontre barbearias e marque horários." }),
    );
    expect(acoes.setAccountType).toHaveBeenCalledWith("cliente");

    await fireEvent.press(
      screen.getByRole("radio", { name: "Tenho uma barbearia. Cadastre sua barbearia e receba agendamentos." }),
    );
    expect(acoes.setAccountType).toHaveBeenCalledWith("dono");
  });

  it("digita o telefone e envia ou usa outra conta", async () => {
    const acoes = criarAcoes();
    mockUseCompletarCadastroViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<CompletarCadastro />);

    await fireEvent.changeText(screen.getByLabelText("Telefone celular"), "86999990000");
    expect(acoes.setPhone).toHaveBeenCalledWith("(86) 99999-0000");

    await fireEvent.press(screen.getByRole("button", { name: "Continuar" }));
    expect(acoes.submit).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Usar outra conta" }));
    expect(acoes.useAnotherAccount).toHaveBeenCalledTimes(1);
  });

  it("enquanto salva mostra Salvando e desabilita o botão", async () => {
    mockUseCompletarCadastroViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<CompletarCadastro />);

    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
  });

  it("mostra o erro geral do formulário", async () => {
    mockUseCompletarCadastroViewModel.mockReturnValue([
      criarEstado({ errorMessage: "Erro inesperado. Tente de novo." }),
      criarAcoes(),
    ]);

    await comTema(<CompletarCadastro />);

    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();
  });
});
