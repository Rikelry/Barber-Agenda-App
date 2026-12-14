// jest.mock de "expo-image": o Avatar não precisa carregar imagem real no teste.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolvemos
// insets fixos e um SafeAreaView simples para a tela montar.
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
const mockUseProfissionaisBarbeariaViewModel = jest.fn();
jest.mock("@/viewmodel/useProfissionaisBarbeariaViewModel", () => ({
  useProfissionaisBarbeariaViewModel: () => mockUseProfissionaisBarbeariaViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Professional } from "@/model/entities/professional";
import Profissionais from "@/view/minhas-barbearias/[id]/profissionais";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  ProfissionaisBarbeariaActions,
  ProfissionaisBarbeariaState,
} from "@/viewmodel/useProfissionaisBarbeariaViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const profissional: Professional = {
  id: "p1",
  barbershopId: "b1",
  name: "Lucas Silva",
  email: "lucas@provedor.com",
  phone: "86999990000",
  specialty: "Cabelo",
  avatarUrl: null,
};

const criarEstado = (over: Partial<ProfissionaisBarbeariaState> = {}): ProfissionaisBarbeariaState => ({
  status: "content",
  professionals: [],
  editing: null,
  form: { name: "", phone: "", email: "", password: "", specialty: "" },
  fieldErrors: {},
  saving: false,
  confirmingRemoveId: null,
  confirmingRemoveName: null,
  removeError: null,
  canJoin: false,
  joining: false,
  joinMessage: null,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): ProfissionaisBarbeariaActions => ({
  joinAsProfessional: jest.fn(),
  openMyAgenda: jest.fn(),
  openNew: jest.fn(),
  openEdit: jest.fn(),
  closeForm: jest.fn(),
  setField: jest.fn(),
  submit: jest.fn(),
  askRemove: jest.fn(),
  dismissRemove: jest.fn(),
  confirmRemove: jest.fn(),
  retry: jest.fn(),
  goBack: jest.fn(),
});

const ultimo = <T,>(lista: T[]): T => lista[lista.length - 1];

describe("Profissionais da barbearia", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento dos profissionais", async () => {
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "loading" }),
      criarAcoes(),
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByRole("header", { name: "Profissionais" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando profissionais")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Erro inesperado. Tente de novo." }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("sem profissionais mostra o aviso de vazio e o botão de adicionar", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Nenhum profissional cadastrado. Toque no + para adicionar.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Adicionar profissional" }));
    expect(acoes.openNew).toHaveBeenCalledTimes(1);
  });

  it("lista os profissionais e permite editar e remover", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ professionals: [profissional] }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Lucas Silva")).toBeTruthy();
    expect(screen.getByText("Cabelo")).toBeTruthy();
    expect(screen.getByText(/lucas@provedor\.com/)).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Editar Lucas Silva" }));
    await fireEvent.press(screen.getByRole("button", { name: "Remover Lucas Silva" }));

    expect(acoes.openEdit).toHaveBeenCalledWith(profissional);
    expect(acoes.askRemove).toHaveBeenCalledWith("p1");
  });

  it("mostra o convite para o dono atender e entra na equipe", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ canJoin: true }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Você também atende aqui?")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Eu também atendo aqui" }));
    expect(acoes.joinAsProfessional).toHaveBeenCalledTimes(1);
  });

  it("enquanto entra na equipe mostra o rótulo e bloqueia o botão", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ canJoin: true, joining: true }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    const botao = screen.getByRole("button", { name: "Entrando na equipe..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.joinAsProfessional).not.toHaveBeenCalled();
  });

  it("depois de atender mostra o aviso e abre a agenda da barbearia", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ joinMessage: "Pronto! Você agora atende aqui." }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Pronto! Você agora atende aqui.")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Abrir agenda da barbearia" }));
    expect(acoes.openMyAgenda).toHaveBeenCalledTimes(1);
  });

  it("abre o formulário de novo profissional e envia os dados", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ editing: "novo" }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByRole("header", { name: "Novo Profissional" })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Nome completo"), "Ana Souza");
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar" }));

    expect(acoes.setField).toHaveBeenCalledWith("name", "Ana Souza");
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("edita o profissional com o e-mail travado e salva", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({
        editing: "p1",
        professionals: [profissional],
        form: { name: "Lucas Silva", phone: "86999990000", email: "lucas@provedor.com", password: "", specialty: "Cabelo" },
      }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByRole("header", { name: "Editar Profissional" })).toBeTruthy();
    expect(screen.getByLabelText("E-mail de acesso (não muda)")).toBeDisabled();

    await fireEvent.press(screen.getByRole("button", { name: "Fechar formulário" }));
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(acoes.closeForm).toHaveBeenCalledTimes(1);
    expect(acoes.submit).toHaveBeenCalledTimes(1);
  });

  it("enquanto salva mostra o rótulo e bloqueia o envio", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ editing: "novo", saving: true }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    const botao = screen.getByRole("button", { name: "Salvando..." });
    expect(botao).toBeDisabled();

    await fireEvent.press(botao);
    expect(acoes.submit).not.toHaveBeenCalled();
  });

  it("mostra a mensagem de erro do formulário", async () => {
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({ editing: "novo", errorMessage: "E-mail de acesso já está em uso." }),
      criarAcoes(),
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("E-mail de acesso já está em uso.")).toBeTruthy();
  });

  it("confirma a remoção pelo diálogo", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({
        professionals: [profissional],
        confirmingRemoveId: "p1",
        confirmingRemoveName: "Lucas Silva",
      }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Remover profissional?")).toBeTruthy();
    expect(screen.getByText("Lucas Silva sai da equipe desta barbearia.")).toBeTruthy();

    await fireEvent.press(ultimo(screen.getAllByRole("button", { name: "Remover Lucas Silva" })));
    expect(acoes.confirmRemove).toHaveBeenCalledTimes(1);
  });

  it("fecha o diálogo de remoção ao voltar", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({
        professionals: [profissional],
        confirmingRemoveId: "p1",
        confirmingRemoveName: "Lucas Silva",
      }),
      acoes,
    ]);

    await comTema(<Profissionais />);

    await fireEvent.press(ultimo(screen.getAllByRole("button", { name: "Voltar" })));
    expect(acoes.dismissRemove).toHaveBeenCalledTimes(1);
  });

  it("mostra o erro de remoção dentro do diálogo", async () => {
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([
      criarEstado({
        professionals: [profissional],
        confirmingRemoveId: "p1",
        confirmingRemoveName: "Lucas Silva",
        removeError: "Não foi possível remover o profissional.",
      }),
      criarAcoes(),
    ]);

    await comTema(<Profissionais />);

    expect(screen.getByText("Não foi possível remover o profissional.")).toBeTruthy();
  });

  it("volta ao tocar em Voltar no cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseProfissionaisBarbeariaViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Profissionais />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });
});
