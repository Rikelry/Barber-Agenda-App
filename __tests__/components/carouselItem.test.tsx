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

import { CarouselItem } from "@/view/components/carousel/carouselItem";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { SharedValue } from "react-native-reanimated";

// Objeto mínimo que satisfaz SharedValue: o mock de useAnimatedStyle/interpolate só lê o campo value.
const scrollXDeTeste = { value: 0 } as unknown as SharedValue<number>;

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("CarouselItem", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renderiza o conteúdo recebido como filho", async () => {
    await comTema(
      <CarouselItem
        index={0}
        itemCount={1}
        width={200}
        height={120}
        gap={8}
        layout="multi-browse"
        expandedWidth={200}
        collapsedWidth={120}
        scrollX={scrollXDeTeste}
      >
        <Text>Conteúdo do item</Text>
      </CarouselItem>,
    );

    expect(screen.getByText("Conteúdo do item")).toBeTruthy();
  });

  it("expõe um botão com o rótulo acessível e dispara onPress ao tocar", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <CarouselItem
        index={0}
        itemCount={1}
        width={200}
        height={120}
        gap={8}
        layout="multi-browse"
        expandedWidth={200}
        collapsedWidth={120}
        scrollX={scrollXDeTeste}
        onPress={aoTocar}
        accessibilityLabel="Abrir corte degradê"
      >
        <Text>Conteúdo do item</Text>
      </CarouselItem>,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Abrir corte degradê" }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });

  it("não cria botão quando não recebe onPress", async () => {
    await comTema(
      <CarouselItem
        index={0}
        itemCount={1}
        width={200}
        height={120}
        gap={8}
        layout="multi-browse"
        expandedWidth={200}
        collapsedWidth={120}
        scrollX={scrollXDeTeste}
      >
        <Text>Conteúdo do item</Text>
      </CarouselItem>,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Conteúdo do item")).toBeTruthy();
  });
});
