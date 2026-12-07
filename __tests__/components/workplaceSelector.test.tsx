import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { WorkplaceSelector } from "@/view/components/agenda/WorkplaceSelector";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const OPCOES = [
  { id: "central", name: "Barbearia Central" },
  { id: "sul", name: "Barbearia Sul" },
];

describe("WorkplaceSelector", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra a barbearia selecionada", async () => {
    await comTema(
      <WorkplaceSelector
        options={OPCOES}
        selectedId="central"
        onSelect={jest.fn()}
      />,
    );

    expect(screen.getByText("Barbearia Central")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Barbearia: Barbearia Central" }),
    ).toBeTruthy();
  });

  it("abre o menu e escolhe outra barbearia", async () => {
    // O método nativo measureInWindow é um mock no-op: forçamos a posição medida para o menu abrir.
    const metodosNativos =
      require("@react-native/jest-preset/jest/MockNativeMethods").default;
    metodosNativos.measureInWindow.mockImplementation(
      (cb: (x: number, y: number, w: number, h: number) => void) =>
        cb(0, 0, 0, 0),
    );
    const aoSelecionar = jest.fn();
    await comTema(
      <WorkplaceSelector
        options={OPCOES}
        selectedId="central"
        onSelect={aoSelecionar}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Barbearia: Barbearia Central" }),
    );

    await fireEvent.press(
      await screen.findByRole("menuitem", { name: "Barbearia Sul" }),
    );

    expect(aoSelecionar).toHaveBeenCalledWith("sul");
  });

  it("com uma barbearia só, mostra o nome sem ação de menu", async () => {
    await comTema(
      <WorkplaceSelector
        options={[{ id: "central", name: "Barbearia Central" }]}
        selectedId="central"
        onSelect={jest.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Barbearia: Barbearia Central" }),
    ).toBeNull();
    expect(screen.getByText("Barbearia Central")).toBeTruthy();
  });
});
