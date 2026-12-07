// jest.mock de "expo-image": isola o componente nativo de imagem do Thumbnail para o teste focar nos rótulos e no toque.
jest.mock("expo-image", () => ({ Image: () => null }));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import {
  ProfileBarbershopCard,
  ProfileMenuItem,
  ProfileSection,
} from "@/view/components/profileMenu/ProfileMenu";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ProfileSection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o título em maiúsculas como cabeçalho e renderiza os itens", async () => {
    await comTema(
      <ProfileSection title="Conta">
        <ProfileMenuItem icon="person" title="Meus dados" onPress={jest.fn()} />
      </ProfileSection>,
    );

    expect(screen.getByRole("header", { name: "CONTA" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Meus dados" })).toBeTruthy();
  });
});

describe("ProfileMenuItem", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra título e descrição, e dispara onPress ao toque", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <ProfileMenuItem
        icon="bell"
        title="Notificações"
        description="Escolha o que avisar"
        onPress={aoTocar}
      />,
    );

    expect(screen.getByText("Notificações")).toBeTruthy();
    expect(screen.getByText("Escolha o que avisar")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Notificações, Escolha o que avisar",
      }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});

describe("ProfileBarbershopCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o nome e a instrução de gerenciar, e dispara onPress ao toque", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <ProfileBarbershopCard
        name="Barbearia Central"
        imageUrl={null}
        onPress={aoTocar}
      />,
    );

    expect(screen.getByText("Barbearia Central")).toBeTruthy();
    expect(screen.getByText("Gerencie seu estabelecimento")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Barbearia Central, gerencie seu estabelecimento",
      }),
    );

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
