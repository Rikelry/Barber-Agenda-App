// BottomSheet usa useSafeAreaInsets: sem SafeAreaProvider no teste, devolve insets fixos.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// expo-symbols: renderiza um Text vazio com testID por símbolo. Sem texto, não polui o
// nome acessível dos botões (que têm ícone), mas permite localizar o ícone de "selecionado".
jest.mock("expo-symbols", () => {
  const { Text } = require("react-native");
  return {
    SymbolView: ({ name }: { name: { ios: string; android: string; web: string } }) => (
      <Text testID={`simbolo:${name.android}`} />
    ),
  };
});

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import {
  AccountSwitcherSheet,
  type AccountSwitcherItem,
} from "@/view/components/accountSwitcher";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const CONTAS: AccountSwitcherItem[] = [
  {
    userId: "u1",
    name: "Ana Souza",
    email: "ana@exemplo.com",
    avatarUrl: null,
    active: true,
    needsLogin: false,
  },
  {
    userId: "u2",
    name: "Bruno Lima",
    email: "bruno@exemplo.com",
    avatarUrl: null,
    active: false,
    needsLogin: true,
  },
  {
    userId: "u3",
    name: "Caio Reis",
    email: "caio@exemplo.com",
    avatarUrl: null,
    active: false,
    needsLogin: false,
  },
];

const ROTULO_ANA = "Ana Souza, ana@exemplo.com, em uso";
const ROTULO_BRUNO = "Bruno Lima, bruno@exemplo.com, precisa entrar de novo";
const ROTULO_CAIO = "Caio Reis, caio@exemplo.com, toque para usar";

const propsBase = () => ({
  visible: true,
  accounts: CONTAS,
  busyAccountId: null as string | null,
  error: null as string | null,
  onClose: jest.fn(),
  onSelect: jest.fn(),
  onAdd: jest.fn(),
  onRemove: jest.fn(),
});

// Conta, na árvore serializada, os elementos de host cujo tipo bate com o padrão
// (ex.: o ActivityIndicator vira um host "ActivityIndicatorView" no iOS).
const contarNoTipo = (padrao: RegExp): number => {
  const visitar = (no: unknown): number => {
    if (no === null || no === undefined || typeof no === "string") return 0;
    if (Array.isArray(no)) return no.reduce<number>((total, filho) => total + visitar(filho), 0);
    const elemento = no as { type?: unknown; children?: unknown };
    const combina = typeof elemento.type === "string" && padrao.test(elemento.type) ? 1 : 0;
    return combina + visitar(elemento.children);
  };
  return visitar(screen.toJSON());
};

describe("AccountSwitcherSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("descreve cada conta com nome, e-mail e estado", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} />);

    expect(
      screen.getByRole("button", { name: ROTULO_ANA }).props.accessibilityState,
    ).toMatchObject({ selected: true, disabled: false });
    expect(
      screen.getByRole("button", { name: ROTULO_BRUNO }).props.accessibilityState,
    ).toMatchObject({ selected: false, disabled: false });
    expect(screen.getByRole("button", { name: ROTULO_CAIO })).toBeTruthy();
  });

  it("marca a conta em uso com o ícone de selecionado", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} />);

    expect(screen.getByTestId("simbolo:check_circle", { includeHiddenElements: true })).toBeTruthy();
    expect(contarNoTipo(/indicator|progress/i)).toBe(0);
  });

  it("mostra o indicador de atividade na conta ocupada e não o de selecionado", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} busyAccountId="u1" />);

    expect(contarNoTipo(/indicator|progress/i)).toBe(1);
    expect(screen.queryByTestId("simbolo:check_circle", { includeHiddenElements: true })).toBeNull();
  });

  it("sem estado ativo nem ocupado, não mostra indicador nem selecionado", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} accounts={[CONTAS[2]]} />);

    expect(contarNoTipo(/indicator|progress/i)).toBe(0);
    expect(screen.queryByTestId("simbolo:check_circle", { includeHiddenElements: true })).toBeNull();
  });

  it("mostra o aviso de sessão expirada na conta que precisa entrar de novo", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} />);

    expect(screen.getByText("Sessão expirada · toque para entrar de novo")).toBeTruthy();
  });

  it("não mostra o aviso de sessão expirada quando nenhuma conta precisa de login", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} accounts={[CONTAS[2]]} />);

    expect(screen.queryByText("Sessão expirada · toque para entrar de novo")).toBeNull();
  });

  it("seleciona a conta ao tocar na linha", async () => {
    const props = propsBase();
    await comTema(<AccountSwitcherSheet {...props} />);

    await fireEvent.press(screen.getByRole("button", { name: ROTULO_BRUNO }));

    expect(props.onSelect).toHaveBeenCalledWith(CONTAS[1]);
  });

  it("não seleciona enquanto há uma conta ocupada", async () => {
    const props = propsBase();
    await comTema(<AccountSwitcherSheet {...props} busyAccountId="u2" />);

    const linha = screen.getByRole("button", { name: ROTULO_BRUNO });
    expect(linha.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(linha);

    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it("mostra o botão de remover só para contas que não estão em uso", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} />);

    expect(screen.getByRole("button", { name: "Remover Bruno Lima deste aparelho" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remover Caio Reis deste aparelho" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remover Ana Souza deste aparelho" })).toBeNull();
  });

  it("remove a conta ao tocar no botão de remover", async () => {
    const props = propsBase();
    await comTema(<AccountSwitcherSheet {...props} />);

    await fireEvent.press(screen.getByRole("button", { name: "Remover Caio Reis deste aparelho" }));

    expect(props.onRemove).toHaveBeenCalledWith(CONTAS[2]);
  });

  it("adiciona outra conta quando não há conta ocupada", async () => {
    const props = propsBase();
    await comTema(<AccountSwitcherSheet {...props} />);

    const botao = screen.getByRole("button", { name: "Adicionar outra conta" });
    expect(botao.props.accessibilityState).toMatchObject({ disabled: false });

    await fireEvent.press(botao);

    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  it("não adiciona outra conta enquanto há uma conta ocupada", async () => {
    const props = propsBase();
    await comTema(<AccountSwitcherSheet {...props} busyAccountId="u1" />);

    const botao = screen.getByRole("button", { name: "Adicionar outra conta" });
    expect(botao.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(botao);

    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("mostra o erro da folha com região viva política", async () => {
    await comTema(
      <AccountSwitcherSheet {...propsBase()} error="Não foi possível remover a conta." />,
    );

    expect(
      screen.getByText("Não foi possível remover a conta.").props.accessibilityLiveRegion,
    ).toBe("polite");
  });

  it("não mostra erro quando não há", async () => {
    await comTema(<AccountSwitcherSheet {...propsBase()} />);

    expect(screen.queryByText("Não foi possível remover a conta.")).toBeNull();
  });
});
