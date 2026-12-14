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
const mockUseNovaBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useNovaBarbeariaViewModel", () => ({
  useNovaBarbeariaViewModel: () => mockUseNovaBarbeariaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import NovaBarbearia from "@/view/minhas-barbearias/nova";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { BarbershopForm } from "@/usecase/iOwnerUseCases";
import type {
  NovaBarbeariaActions,
  NovaBarbeariaState,
} from "@/viewmodel/useNovaBarbeariaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const FORM: BarbershopForm = {
  name: "",
  phone: "",
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

const criarEstado = (over: Partial<NovaBarbeariaState> = {}): NovaBarbeariaState => ({
  form: FORM,
  fieldErrors: {},
  logoUri: null,
  saving: false,
  errorMessage: null,
  barbershopNameMaxLength: 20,
  ...over,
});

const criarAcoes = (): NovaBarbeariaActions => ({
  setField: jest.fn(),
  pickLogo: jest.fn(),
  submit: jest.fn(),
  goBack: jest.fn(),
});

describe("NovaBarbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("preenche os campos e cria a barbearia", async () => {
    const acoes = criarAcoes();
    mockUseNovaBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<NovaBarbearia />);

    expect(screen.getByRole("header", { name: "Nova barbearia" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Foto da barbearia" }));
    expect(acoes.pickLogo).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText("Nome da barbearia"), "Studio");
    expect(acoes.setField).toHaveBeenCalledWith("name", "Studio");

    await fireEvent.changeText(screen.getByLabelText("Telefone comercial"), "11987654321");
    expect(acoes.setField).toHaveBeenCalledWith("phone", "(11) 98765-4321");

    await fireEvent.press(screen.getByRole("button", { name: "Criar barbearia" }));
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("com foto escolhida mostra a troca de foto", async () => {
    const acoes = criarAcoes();
    mockUseNovaBarbeariaViewModel.mockReturnValue([
      criarEstado({ form: { ...FORM, name: "Studio" }, logoUri: "file://logo.png" }),
      acoes,
    ]);

    await comTema(<NovaBarbearia />);

    expect(screen.getByText("Toque na foto para trocar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Trocar foto da barbearia" }));
    expect(acoes.pickLogo).toHaveBeenCalledTimes(1);
  });

  it("enquanto cria mostra Criando e desabilita o botão", async () => {
    mockUseNovaBarbeariaViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<NovaBarbearia />);

    expect(screen.getByRole("button", { name: "Criando..." })).toBeDisabled();
  });

  it("mostra o erro geral e os erros de campo", async () => {
    mockUseNovaBarbeariaViewModel.mockReturnValue([
      criarEstado({ errorMessage: "Erro inesperado. Tente de novo.", fieldErrors: { name: "Informe o nome" } }),
      criarAcoes(),
    ]);

    await comTema(<NovaBarbearia />);

    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();
    expect(screen.getByText("Informe o nome")).toBeTruthy();
  });
});
