// jest.mock de "expo-image": isola o módulo nativo de imagem para o teste validar
// os rótulos e o toque sem renderizar/carregar a foto de verdade.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { PhotoPicker } from "@/view/components/photoPicker";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("PhotoPicker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo quando não há foto escolhida", async () => {
    await comTema(
      <PhotoPicker uri={null} label="Foto de perfil" onPick={jest.fn()} />,
    );

    expect(screen.getByText("Foto de perfil")).toBeTruthy();
    expect(screen.getByLabelText("Foto de perfil")).toBeTruthy();
  });

  it("mostra 'Trocar foto' e chama onPick quando já há foto", async () => {
    const aoEscolher = jest.fn();
    await comTema(
      <PhotoPicker
        uri="file://foto.jpg"
        label="Foto de perfil"
        onPick={aoEscolher}
      />,
    );

    expect(screen.getByText("Trocar foto")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Trocar foto de perfil"));

    expect(aoEscolher).toHaveBeenCalledTimes(1);
  });

  it("não chama onPick quando está desabilitado", async () => {
    const aoEscolher = jest.fn();
    await comTema(
      <PhotoPicker
        uri={null}
        label="Foto de perfil"
        onPick={aoEscolher}
        disabled
      />,
    );

    await fireEvent.press(screen.getByLabelText("Foto de perfil"));

    expect(aoEscolher).not.toHaveBeenCalled();
  });
});
