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
const mockUsePerfilViewModel = jest.fn();
jest.mock("@/viewmodel/usePerfilViewModel", () => ({
  usePerfilViewModel: () => mockUsePerfilViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { User } from "@/model/entities/user";
import DadosPessoais from "@/view/perfil/dados";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  PerfilActions,
  PerfilState,
} from "@/viewmodel/usePerfilViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const USUARIO: User = {
  id: "u1",
  name: "Ana",
  phone: "11987654321",
  email: "ana@x.com",
  avatarUrl: null,
  memberSince: new Date(2023, 4, 10),
};

const criarEstado = (over: Partial<PerfilState> = {}): PerfilState => ({
  status: "content",
  user: USUARIO,
  form: { name: "Ana", phone: "(11) 98765-4321", currentPassword: "", newPassword: "" },
  fieldErrors: {},
  showCurrentPassword: false,
  showNewPassword: false,
  saving: false,
  errorMessage: null,
  successMessage: null,
  roles: ["cliente"],
  isOwner: false,
  isProfessional: false,
  isAdmin: false,
  barbershop: null,
  otherBarbershops: 0,
  confirmingLogout: false,
  confirmingDelete: false,
  deleting: false,
  deleteError: null,
  accountsOpen: false,
  accounts: [],
  busyAccountId: null,
  accountsError: null,
  ...over,
});

const criarAcoes = (): PerfilActions => ({
  setField: jest.fn(),
  toggleShowCurrentPassword: jest.fn(),
  toggleShowNewPassword: jest.fn(),
  save: jest.fn(),
  retry: jest.fn(),
  registerBarbershop: jest.fn(),
  openPersonalData: jest.fn(),
  goBack: jest.fn(),
  openWorkplace: jest.fn(),
  openPortfolio: jest.fn(),
  openModeration: jest.fn(),
  openBarbershop: jest.fn(),
  openHours: jest.fn(),
  openProfessionals: jest.fn(),
  openServices: jest.fn(),
  askLogout: jest.fn(),
  dismissLogout: jest.fn(),
  logout: jest.fn(),
  askDelete: jest.fn(),
  dismissDelete: jest.fn(),
  deleteAccount: jest.fn(),
  openAccounts: jest.fn(),
  closeAccounts: jest.fn(),
  selectAccount: jest.fn(),
  addAccount: jest.fn(),
  removeAccount: jest.fn(),
});

describe("DadosPessoais", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento e volta pelo cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "loading", user: null }),
      acoes,
    ]);

    await comTema(<DadosPessoais />);

    expect(screen.getByRole("header", { name: "Dados pessoais" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando seus dados")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "error", user: null, errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<DadosPessoais />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
    expect(screen.getByText("Erro inesperado. Tente de novo.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("com conteúdo mas sem usuário mostra o erro", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "content", user: null }),
      criarAcoes(),
    ]);

    await comTema(<DadosPessoais />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
  });

  it("no caminho feliz edita nome e telefone e salva", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<DadosPessoais />);

    expect(screen.getByRole("header", { name: "Dados pessoais" })).toBeTruthy();
    expect(screen.getByLabelText("Nome completo")).toBeTruthy();
    expect(screen.getByText("O e-mail não pode ser alterado.")).toBeTruthy();
    expect(screen.getByLabelText("E-mail")).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Nome completo"), "Ana Maria");
    expect(acoes.setField).toHaveBeenCalledWith("name", "Ana Maria");

    await fireEvent.changeText(screen.getByLabelText("Telefone celular"), "86999990000");
    expect(acoes.setField).toHaveBeenCalledWith("phone", "(86) 99999-0000");

    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    expect(acoes.save).toHaveBeenCalledTimes(1);
  });

  it("enquanto salva mostra Salvando e desabilita o botão", async () => {
    mockUsePerfilViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<DadosPessoais />);

    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
  });

  it("mostra os erros de campo e as mensagens de erro e sucesso", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({
        fieldErrors: { name: "Informe seu nome" },
        errorMessage: "Não foi possível salvar.",
        successMessage: "Dados atualizados.",
      }),
      criarAcoes(),
    ]);

    await comTema(<DadosPessoais />);

    expect(screen.getByText("Informe seu nome")).toBeTruthy();
    expect(screen.getByText("Não foi possível salvar.")).toBeTruthy();
    expect(screen.getByText("Dados atualizados.")).toBeTruthy();
  });
});
