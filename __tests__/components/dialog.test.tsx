import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { Dialog } from "@/view/components/dialog/Dialog";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Dialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra título, texto de apoio e ações quando visível", async () => {
    await comTema(
      <Dialog
        visible
        title="Excluir barbearia"
        supportingText="Essa ação não pode ser desfeita"
        onDismiss={jest.fn()}
        actions={<Text>Confirmar</Text>}
      />,
    );

    expect(screen.getByText("Excluir barbearia")).toBeTruthy();
    expect(screen.getByText("Essa ação não pode ser desfeita")).toBeTruthy();
    expect(screen.getByText("Confirmar")).toBeTruthy();
  });

  it("fecha ao tocar fora do conteúdo", async () => {
    const aoFechar = jest.fn();
    await comTema(
      <Dialog
        visible
        title="Excluir barbearia"
        onDismiss={aoFechar}
        actions={<Text>Confirmar</Text>}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Fechar", includeHiddenElements: true }),
    );

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("não mostra o conteúdo quando invisível", async () => {
    await comTema(
      <Dialog
        visible={false}
        title="Excluir barbearia"
        onDismiss={jest.fn()}
        actions={<Text>Confirmar</Text>}
      />,
    );

    expect(screen.queryByText("Excluir barbearia")).toBeNull();
  });
});
