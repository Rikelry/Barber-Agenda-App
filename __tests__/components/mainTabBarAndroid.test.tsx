// jest.mock de "@expo/ui/jetpack-compose": no Jest não há Jetpack Compose. Cada peça vira uma View
// simples que guarda as props, para conferir o que a barra nativa recebe (seleção, toque, ícones).
jest.mock("@expo/ui/jetpack-compose", () => {
  const { Pressable, Text: RNText, View } = require("react-native");
  const Slot = ({ children }: { children?: unknown }) => children;
  const NavigationBarItem = ({
    selected,
    onClick,
    children,
  }: {
    selected: boolean;
    onClick?: () => void;
    children?: unknown;
  }) => (
    <Pressable testID="item" accessibilityState={{ selected }} onPress={onClick}>
      {children}
    </Pressable>
  );
  NavigationBarItem.Icon = Slot;
  NavigationBarItem.SelectedIcon = Slot;
  NavigationBarItem.Label = Slot;
  return {
    Host: ({ children }: { children?: unknown }) => <View testID="host">{children}</View>,
    NavigationBar: ({ children, containerColor }: { children?: unknown; containerColor?: string }) => (
      <View testID="navigation-bar" accessibilityHint={containerColor}>
        {children}
      </View>
    ),
    NavigationBarItem,
    Icon: () => null,
    Text: ({ children }: { children?: unknown }) => <RNText>{children}</RNText>,
  };
});

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { MainTabBar } from "@/view/components/mainTabBar/MainTabBar.android";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import { lightColors } from "@/view/theme";

const comTema = (ui: ReactElement) => render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("MainTabBar (Android, NavigationBar nativa)", () => {
  it("mostra um item por aba visível, com o rótulo, na ordem da ViewModel", async () => {
    await comTema(<MainTabBar active="inicio" tabs={["inicio", "agendas", "gestao", "perfil"]} onNavigate={jest.fn()} />);
    expect(screen.getAllByTestId("item")).toHaveLength(4);
    expect(screen.getAllByText(/Início|Agendas|Trabalho|Perfil/).map((t) => t.props.children)).toEqual([
      "Início",
      "Agendas",
      "Trabalho",
      "Perfil",
    ]);
  });

  it("só a aba ativa vai selecionada (o indicador nativo acompanha a tela)", async () => {
    await comTema(<MainTabBar active="perfil" tabs={["inicio", "agendas", "perfil"]} onNavigate={jest.fn()} />);
    expect(screen.getAllByTestId("item").map((i) => i.props.accessibilityState.selected)).toEqual([false, false, true]);
  });

  it("tocar num item navega para a chave dele", async () => {
    const aoNavegar = jest.fn();
    await comTema(<MainTabBar active="inicio" tabs={["inicio", "agendas", "perfil"]} onNavigate={aoNavegar} />);
    await fireEvent.press(screen.getAllByTestId("item")[1]!);
    expect(aoNavegar).toHaveBeenCalledWith("agendas");
  });

  it("usa o fundo surfaceContainer do tema", async () => {
    await comTema(<MainTabBar active="inicio" tabs={["inicio", "perfil"]} onNavigate={jest.fn()} />);
    expect(screen.getByTestId("navigation-bar").props.accessibilityHint).toBe(lightColors.surfaceContainer);
  });
});
