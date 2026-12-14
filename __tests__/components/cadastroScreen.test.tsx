// jest.mock de "expo-image": a foto da barbearia (PhotoPicker) não precisa carregar imagem real
// para o teste validar textos e toques.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolvemos
// insets fixos e um SafeAreaView simples para a tela de cadastro montar.
jest.mock("react-native-safe-area-context", () => {
  const react = require("react");
  const NativeView = require("react-native").View;
  return {
    SafeAreaView: ({ children, ...props }: { children?: unknown }) =>
      react.createElement(NativeView, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// jest.mock da ViewModel da tela: o teste controla o passo/estado e observa as ações.
const mockUseCadastroViewModel = jest.fn();
jest.mock("@/viewmodel/useCadastroViewModel", () => ({
  useCadastroViewModel: () => mockUseCadastroViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import Cadastro from "@/view/(auth)/cadastro";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { CadastroActions, CadastroState } from "@/viewmodel/useCadastroViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const criarEstado = (over: Partial<CadastroState> = {}): CadastroState => ({
  step: "tipo",
  accountType: "cliente",
  totalSteps: 2,
  form: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  fieldErrors: {},
  barbershop: {
    name: "",
    phone: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
  },
  barbershopErrors: {},
  logoUri: null,
  loading: false,
  errorMessage: null,
  barbershopNameMaxLength: 20,
  ...over,
});

const criarAcoes = (): CadastroActions => ({
  setAccountType: jest.fn(),
  next: jest.fn(),
  setField: jest.fn(),
  submit: jest.fn(),
  setBarbershopField: jest.fn(),
  pickLogo: jest.fn(),
  submitBarbershop: jest.fn(),
  skipBarbershop: jest.fn(),
  goBack: jest.fn(),
});

describe("Cadastro", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("no passo do tipo de conta mostra as opções e avança", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([criarEstado({ step: "tipo" }), acoes]);

    await comTema(<Cadastro />);

    expect(screen.getByRole("header", { name: "Criar conta" })).toBeTruthy();
    expect(screen.getByText("Como você vai usar o app?")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("radio", { name: "Tenho uma barbearia. Cadastre sua barbearia e receba agendamentos." }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Continuar" }));

    expect(acoes.setAccountType).toHaveBeenCalledWith("dono");
    expect(acoes.next).toHaveBeenCalledTimes(1);
  });

  it("no passo dos dados envia o cadastro do cliente e preenche os campos", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([criarEstado({ step: "dados" }), acoes]);

    await comTema(<Cadastro />);

    expect(screen.getByRole("header", { name: "Seus dados" })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Nome completo"), "Lucas Silva");
    await fireEvent.press(screen.getByRole("button", { name: "Criar conta" }));

    expect(acoes.setField).toHaveBeenCalledWith("name", "Lucas Silva");
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("no passo dos dados o dono vê o botão Continuar", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([
      criarEstado({ step: "dados", accountType: "dono", totalSteps: 3 }),
      acoes,
    ]);

    await comTema(<Cadastro />);

    await fireEvent.press(screen.getByRole("button", { name: "Continuar" }));

    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("enquanto cria a conta mostra o rótulo e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([criarEstado({ step: "dados", loading: true }), acoes]);

    await comTema(<Cadastro />);

    const botao = screen.getByRole("button", { name: "Criando conta..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.submit).not.toHaveBeenCalled();
  });

  it("mostra a mensagem de erro do cadastro", async () => {
    mockUseCadastroViewModel.mockReturnValue([
      criarEstado({ step: "dados", errorMessage: "E-mail já cadastrado." }),
      criarAcoes(),
    ]);

    await comTema(<Cadastro />);

    expect(screen.getByText("E-mail já cadastrado.")).toBeTruthy();
  });

  it("no passo da barbearia mostra os campos e as ações do dono", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([
      criarEstado({ step: "barbearia", accountType: "dono", totalSteps: 3 }),
      acoes,
    ]);

    await comTema(<Cadastro />);

    expect(screen.getByRole("header", { name: "Sua barbearia" })).toBeTruthy();
    expect(screen.getByText("Sua conta foi criada. Agora, os dados da barbearia.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Adicionar foto da barbearia" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cadastrar barbearia" }));
    await fireEvent.press(screen.getByRole("button", { name: "Fazer depois" }));

    expect(acoes.pickLogo).toHaveBeenCalledTimes(1);
    expect(acoes.submitBarbershop).toHaveBeenCalledTimes(1);
    expect(acoes.skipBarbershop).toHaveBeenCalledTimes(1);
  });

  it("volta ao tocar em Voltar no cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseCadastroViewModel.mockReturnValue([criarEstado({ step: "tipo" }), acoes]);

    await comTema(<Cadastro />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });
});
