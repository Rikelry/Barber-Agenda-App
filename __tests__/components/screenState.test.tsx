import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { ScreenState } from "@/view/components/screenState";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ScreenState", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo de carregando no estado de carregamento", async () => {
    await comTema(
      <ScreenState
        status="loading"
        loadingLabel="Carregando agendamentos"
        emptyTitle="Nenhum agendamento"
      />,
    );

    expect(
      screen.getByRole("progressbar", { name: "Carregando agendamentos" }),
    ).toBeTruthy();
  });

  it("mostra o erro e permite tentar de novo", async () => {
    const aoTentar = jest.fn();
    await comTema(
      <ScreenState
        status="error"
        loadingLabel="Carregando agendamentos"
        errorMessage="Sem conexão com o servidor"
        onRetry={aoTentar}
        emptyTitle="Nenhum agendamento"
      />,
    );

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
    expect(screen.getByText("Sem conexão com o servidor")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(aoTentar).toHaveBeenCalledTimes(1);
  });

  it("mostra o estado vazio com título e mensagem", async () => {
    await comTema(
      <ScreenState
        status="empty"
        loadingLabel="Carregando agendamentos"
        emptyTitle="Nenhum agendamento"
        emptyMessage="Marque seu primeiro horário"
      />,
    );

    expect(screen.getByText("Nenhum agendamento")).toBeTruthy();
    expect(screen.getByText("Marque seu primeiro horário")).toBeTruthy();
  });
});
