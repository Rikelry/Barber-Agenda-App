import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { AccountTypeOption } from "@/view/components/accountTypeOption/AccountTypeOption";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const ROTULO = "Cliente. Quero agendar serviços";

describe("AccountTypeOption", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra título e descrição como opção de rádio", async () => {
    await comTema(
      <AccountTypeOption
        icon="person"
        title="Cliente"
        description="Quero agendar serviços"
        selected={false}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Cliente")).toBeTruthy();
    expect(screen.getByText("Quero agendar serviços")).toBeTruthy();
    expect(screen.getByRole("radio", { name: ROTULO })).toBeTruthy();
  });

  it("marca a opção escolhida", async () => {
    await comTema(
      <AccountTypeOption
        icon="person"
        title="Cliente"
        description="Quero agendar serviços"
        selected
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByRole("radio", { name: ROTULO })).toBeChecked();
  });

  it("dispara onPress ao toque", async () => {
    const aoTocar = jest.fn();
    await comTema(
      <AccountTypeOption
        icon="person"
        title="Cliente"
        description="Quero agendar serviços"
        selected={false}
        onPress={aoTocar}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: ROTULO }));

    expect(aoTocar).toHaveBeenCalledTimes(1);
  });
});
