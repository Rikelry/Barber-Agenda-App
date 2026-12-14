// jest.mock de "expo-image": nenhuma imagem real precisa carregar para o teste (Avatar/Thumbnail).
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "@react-native-vector-icons/material-design-icons": troca os ícones nativos da
// barra de abas por um componente vazio para não carregar fontes.
jest.mock("@react-native-vector-icons/material-design-icons", () => ({
  __esModule: true,
  MaterialDesignIcons: () => null,
}));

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

// jest.mock da ViewModel da barra de abas.
const mockNavigate = jest.fn();
jest.mock("@/viewmodel/useTabBarViewModel", () => ({
  useTabBarViewModel: () => [
    { active: "perfil", tabs: ["inicio", "agendas", "perfil"] },
    { navigate: mockNavigate },
  ],
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Barbershop } from "@/model/entities/barbershop";
import type { User } from "@/model/entities/user";
import Perfil from "@/view/(tabs)/perfil";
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

const BARBEARIA: Barbershop = {
  id: "b1",
  name: "Studio X",
  address: "Rua A, 1",
  phone: "111",
  avatarUrl: null,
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

describe("Perfil", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento do perfil", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "loading", user: null }),
      criarAcoes(),
    ]);

    await comTema(<Perfil />);

    expect(screen.getByRole("header", { name: "Perfil" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando perfil")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "error", user: null, errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Perfil />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("com conteúdo mas sem usuário mostra o erro", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ status: "content", user: null }),
      criarAcoes(),
    ]);

    await comTema(<Perfil />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
  });

  it("no caminho feliz do cliente mostra identificação, conta e convite de barbearia", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado({ roles: ["cliente"] }), acoes]);

    await comTema(<Perfil />);

    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Membro desde mai 2023")).toBeTruthy();
    expect(screen.getByLabelText("Funções: Cliente")).toBeTruthy();
    expect(screen.getByRole("header", { name: "CONTA" })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Dados pessoais, Nome, telefone e e-mail" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Cadastrar minha barbearia, Receba agendamentos pelo app" }),
    );

    expect(acoes.openPersonalData).toHaveBeenCalledTimes(1);
    expect(acoes.registerBarbershop).toHaveBeenCalledTimes(1);
  });

  it("profissional vê a seção de trabalho e abre o perfil profissional", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ isProfessional: true, roles: ["cliente", "profissional"] }),
      acoes,
    ]);

    await comTema(<Perfil />);

    expect(screen.getByRole("header", { name: "TRABALHO" })).toBeTruthy();
    expect(screen.getByLabelText("Funções: Cliente, Profissional")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Meu perfil profissional, Especialidade, barbearia e informações profissionais" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Meu portfólio, Fotos dos seus cortes" }),
    );

    expect(acoes.openWorkplace).toHaveBeenCalledTimes(1);
    expect(acoes.openPortfolio).toHaveBeenCalledTimes(1);
  });

  it("administrador vê a seção de administração e abre a moderação", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ isAdmin: true, roles: ["cliente", "admin"] }),
      acoes,
    ]);

    await comTema(<Perfil />);

    expect(screen.getByRole("header", { name: "ADMINISTRAÇÃO" })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Moderação, Barbearias novas, denúncias e bloqueios" }),
    );

    expect(acoes.openModeration).toHaveBeenCalledTimes(1);
  });

  it("dono com barbearia mostra o cartão e os módulos de gestão", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ isOwner: true, roles: ["cliente", "owner"], barbershop: BARBEARIA, otherBarbershops: 1 }),
      acoes,
    ]);

    await comTema(<Perfil />);

    expect(screen.getByText("MINHA BARBEARIA")).toBeTruthy();
    expect(screen.getByLabelText("Studio X, gerencie seu estabelecimento")).toBeTruthy();
    expect(screen.getByText("Você tem mais 1 barbearia. A agenda dela fica na aba Trabalho.")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Studio X, gerencie seu estabelecimento"));
    await fireEvent.press(
      screen.getByRole("button", { name: "Horário de funcionamento, Configure os dias e horários de atendimento" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Profissionais, Gerencie os profissionais da sua barbearia" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Serviços, Gerencie cortes, preços, duração e imagens" }),
    );

    expect(acoes.openBarbershop).toHaveBeenCalledTimes(1);
    expect(acoes.openHours).toHaveBeenCalledTimes(1);
    expect(acoes.openProfessionals).toHaveBeenCalledTimes(1);
    expect(acoes.openServices).toHaveBeenCalledTimes(1);
  });

  it("dono com várias barbearias mostra a contagem no plural", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ isOwner: true, roles: ["cliente", "owner"], barbershop: BARBEARIA, otherBarbershops: 3 }),
      criarAcoes(),
    ]);

    await comTema(<Perfil />);

    expect(
      screen.getByText("Você tem mais 3 barbearias. A agenda delas fica na aba Trabalho."),
    ).toBeTruthy();
  });

  it("dono sem barbearia mostra só o título da seção", async () => {
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ isOwner: true, roles: ["cliente", "owner"], barbershop: null, otherBarbershops: 0 }),
      criarAcoes(),
    ]);

    await comTema(<Perfil />);

    expect(screen.getByRole("header", { name: "MINHA BARBEARIA" })).toBeTruthy();
    expect(screen.queryByText(/Você tem mais/)).toBeNull();
  });

  it("abre e fecha a confirmação de sair da conta", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Perfil />);

    await fireEvent.press(screen.getByRole("button", { name: "Sair da conta" }));
    expect(acoes.askLogout).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Excluir conta" }));
    expect(acoes.askDelete).toHaveBeenCalledTimes(1);
  });

  it("confirmação de sair da conta cancela ou sai", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado({ confirmingLogout: true }), acoes]);

    await comTema(<Perfil />);

    expect(screen.getByText("Sair da conta?")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar sair da conta" }));

    expect(acoes.dismissLogout).toHaveBeenCalledTimes(1);
    expect(acoes.logout).toHaveBeenCalledTimes(1);
  });

  it("confirmação de excluir conta (não dono) exclui ou cancela", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado({ confirmingDelete: true }), acoes]);

    await comTema(<Perfil />);

    expect(screen.getByText("Excluir sua conta?")).toBeTruthy();
    expect(
      screen.getByText("Seus dados pessoais serão apagados e os horários futuros, cancelados. Isso não pode ser desfeito."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Confirmar excluir conta" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));

    expect(acoes.deleteAccount).toHaveBeenCalledTimes(1);
    expect(acoes.dismissDelete).toHaveBeenCalledTimes(1);
  });

  it("dono excluindo conta vê o aviso da barbearia, o erro e o rótulo de exclusão", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([
      criarEstado({ confirmingDelete: true, isOwner: true, deleteError: "Falha ao excluir", deleting: true }),
      acoes,
    ]);

    await comTema(<Perfil />);

    expect(
      screen.getByText(
        "Seus dados pessoais serão apagados e os horários futuros, cancelados. Sua barbearia sai do app e a equipe é desvinculada. Isso não pode ser desfeito.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Falha ao excluir")).toBeTruthy();

    const botao = screen.getByRole("button", { name: "Confirmar excluir conta" });
    expect(botao).toBeDisabled();
  });

  it("abre a folha de trocar de conta", async () => {
    const acoes = criarAcoes();
    mockUsePerfilViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Perfil />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Trocar de conta, Use outra conta sem sair desta" }),
    );

    expect(acoes.openAccounts).toHaveBeenCalledTimes(1);
  });
});
