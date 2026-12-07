import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Tabs, type TabsItem } from "@/view/components/tabs/Tabs";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

type Aba = "proximos" | "historico";

const ABAS: TabsItem<Aba>[] = [
  { key: "proximos", label: "Próximos" },
  { key: "historico", label: "Histórico" },
];

describe("Tabs", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra as abas com rótulo de posição", async () => {
    await comTema(<Tabs items={ABAS} selected="proximos" onSelect={jest.fn()} />);

    expect(
      screen.getByRole("tab", { name: "Próximos, aba 1 de 2" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Histórico, aba 2 de 2" }),
    ).toBeTruthy();
  });

  it("marca a aba ativa com o estado selecionado", async () => {
    await comTema(
      <Tabs items={ABAS} selected="historico" onSelect={jest.fn()} />,
    );

    expect(
      screen.getByRole("tab", { name: "Histórico, aba 2 de 2" }),
    ).toBeSelected();
    expect(
      screen.getByRole("tab", { name: "Próximos, aba 1 de 2" }),
    ).not.toBeSelected();
  });

  it("selecionar outra aba avisa quem escuta", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <Tabs items={ABAS} selected="proximos" onSelect={aoSelecionar} />,
    );

    await fireEvent.press(
      screen.getByRole("tab", { name: "Histórico, aba 2 de 2" }),
    );

    expect(aoSelecionar).toHaveBeenCalledWith("historico");
  });
});
