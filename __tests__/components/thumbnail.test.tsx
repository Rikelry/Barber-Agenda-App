// jest.mock de "expo-image": isola o componente nativo de imagem para o teste validar
// o rótulo acessível e o placeholder sem carregar a foto de verdade.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { DesignSystemProvider } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail/Thumbnail";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Thumbnail", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo acessível com papel de imagem", async () => {
    await comTema(
      <Thumbnail
        uri={null}
        label="Foto da Barbearia Central"
        width={64}
        height={64}
      />,
    );

    expect(
      screen.getByRole("image", { name: "Foto da Barbearia Central" }),
    ).toBeTruthy();
  });

  it("usa o placeholder informado no lugar do ícone padrão", async () => {
    await comTema(
      <Thumbnail
        uri={null}
        label="Foto do serviço Corte"
        width={64}
        height={64}
        placeholder={<Text>Sem foto</Text>}
      />,
    );

    expect(screen.getByText("Sem foto")).toBeTruthy();
  });

  it("mantém o rótulo acessível quando há foto", async () => {
    await comTema(
      <Thumbnail
        uri="file://foto.jpg"
        label="Foto da Barbearia Central"
        width={64}
        height={64}
      />,
    );

    expect(screen.getByLabelText("Foto da Barbearia Central")).toBeTruthy();
  });
});
