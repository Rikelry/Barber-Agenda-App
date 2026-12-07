// jest.mock de "expo-symbols": isola o módulo nativo de ícones (SF Symbols) devolvendo
// os nomes por plataforma como texto, para o teste validar o mapeamento sem render nativo.
jest.mock("expo-symbols", () => {
  const { Text } = require("react-native");
  return {
    SymbolView: ({
      name,
    }: {
      name: { ios: string; android: string; web: string };
    }) => (
      <>
        <Text>{`android:${name.android}`}</Text>
        <Text>{`ios:${name.ios}`}</Text>
      </>
    ),
  };
});

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { Icon } from "@/view/components/icon/Icon";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Icon", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renderiza o símbolo correto de cada plataforma pelo nome", async () => {
    await comTema(<Icon name="home" />);

    expect(
      screen.getByText("android:home", { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(
      screen.getByText("ios:house", { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it("renderiza children no lugar do símbolo quando fornecidos", async () => {
    await comTema(
      <Icon name="home">
        <Text>filho</Text>
      </Icon>,
    );

    expect(screen.getByText("filho")).toBeTruthy();
    expect(screen.queryByText("android:home")).toBeNull();
  });

  it("não renderiza símbolo para nome desconhecido", async () => {
    await comTema(<Icon name="nome-inexistente" />);

    expect(
      screen.queryByText(/^android:/, { includeHiddenElements: true }),
    ).toBeNull();
  });
});
