// jest.mock de react-native-reanimated: isola o módulo de animação (worklets) para o teste rodar no ambiente Jest sem o runtime nativo.
jest.mock("react-native-reanimated", () => {
  const { Image, ScrollView, Text, View } = require("react-native");
  const Animated = { Image, ScrollView, Text, View };

  return {
    __esModule: true,
    default: Animated,
    Animated,
    Extrapolation: { CLAMP: "clamp", EXTEND: "extend", IDENTITY: "identity" },
    interpolate: (value: number) => value,
    useAnimatedStyle: <T,>(factory: () => T) => factory(),
    useAnimatedScrollHandler: <T,>(handler: T) => handler,
    useReducedMotion: () => false,
    useSharedValue: <T,>(value: T) => ({ value }),
  };
});

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { Carousel } from "@/view/components/carousel/carousel";
import { DesignSystemProvider } from "@/view/components/themeProvider";

type ItemTeste = { id: string; label: string };

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const itens: ItemTeste[] = [
  { id: "a", label: "Item A" },
  { id: "b", label: "Item B" },
  { id: "c", label: "Item C" },
];

const renderItem = (item: ItemTeste) => <Text>{item.label}</Text>;
const keyExtractor = (item: ItemTeste) => item.id;

// O carrossel só mostra o conteúdo depois de medir a largura do container, por isso o layout é disparado manualmente.
const medirContainer = async () => {
  const container = screen.root;
  if (!container) throw new Error("Container do carrossel não encontrado");
  await fireEvent.layout(container, { width: 300, height: 200, x: 0, y: 0 });
};

describe("Carousel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("não renderiza nada quando a lista está vazia", async () => {
    await comTema(
      <Carousel data={[]} renderItem={renderItem} keyExtractor={keyExtractor} />,
    );

    expect(screen.toJSON()).toBeNull();
  });

  it("mostra os itens e os indicadores depois de medir a largura do container", async () => {
    await comTema(
      <Carousel data={itens} renderItem={renderItem} keyExtractor={keyExtractor} />,
    );

    await medirContainer();

    expect(screen.getByText("Item A")).toBeTruthy();
    expect(screen.getByText("Item B")).toBeTruthy();
    expect(screen.getByText("Item C")).toBeTruthy();
    expect(screen.getByLabelText("Ir para o item 1")).toBeTruthy();
    expect(screen.getByLabelText("Ir para o item 3")).toBeTruthy();
  });

  it("avança o índice ao tocar no botão de próximo item", async () => {
    const aoMudarIndice = jest.fn();
    await comTema(
      <Carousel
        data={itens}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        showControls
        onIndexChange={aoMudarIndice}
      />,
    );

    await medirContainer();

    await fireEvent.press(screen.getByRole("button", { name: "Próximo item" }));

    expect(aoMudarIndice).toHaveBeenCalledWith(1);
  });
});
