// jest.mock de "expo-image": isola o componente nativo de imagem para o teste focar nos textos sobrepostos.
jest.mock("expo-image", () => ({ Image: () => null }));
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
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { InspirationCategoryCard } from "@/view/components/home/InspirationCategoryCard";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("InspirationCategoryCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra a contagem de imagens, o nome e a descrição da categoria", async () => {
    await comTema(
      <InspirationCategoryCard
        label="Degradê"
        description="Cortes modernos em degradê"
        imageUrl="file://corte.jpg"
        photoCount={3}
      />,
    );

    expect(screen.getByText("3 IMAGENS")).toBeTruthy();
    expect(screen.getByText("Degradê")).toBeTruthy();
    expect(screen.getByText("Cortes modernos em degradê")).toBeTruthy();
  });

  it("usa o rótulo no singular quando há apenas uma imagem", async () => {
    await comTema(
      <InspirationCategoryCard
        label="Barba"
        description="Barba alinhada"
        imageUrl={null}
        photoCount={1}
      />,
    );

    expect(screen.getByText("1 IMAGEM")).toBeTruthy();
  });

  it("mostra 'VER INSPIRAÇÕES' quando a categoria não tem imagens", async () => {
    await comTema(
      <InspirationCategoryCard
        label="Social"
        description="Corte social clássico"
        imageUrl={null}
        photoCount={0}
      />,
    );

    expect(screen.getByText("VER INSPIRAÇÕES")).toBeTruthy();
  });
});
