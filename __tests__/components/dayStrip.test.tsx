import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { DayStrip, type DayStripDay } from "@/view/components/agenda/DayStrip";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const dias: DayStripDay[] = [
  {
    iso: "2026-11-16",
    date: new Date(2026, 10, 16),
    selected: false,
    today: false,
  },
  {
    iso: "2026-11-17",
    date: new Date(2026, 10, 17),
    selected: true,
    today: true,
    marked: true,
  },
  {
    iso: "2026-11-18",
    date: new Date(2026, 10, 18),
    selected: false,
    today: false,
  },
];

describe("DayStrip", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o mês do dia selecionado", async () => {
    await comTema(
      <DayStrip
        days={dias}
        onSelect={jest.fn()}
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        canGoBack
      />,
    );

    expect(screen.getByText("novembro de 2026")).toBeTruthy();
  });

  it("dispara onSelect com o dia escolhido", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <DayStrip
        days={dias}
        onSelect={aoSelecionar}
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        canGoBack
      />,
    );

    await fireEvent.press(screen.getByLabelText(/16 de novembro/));

    expect(aoSelecionar).toHaveBeenCalledWith("2026-11-16");
  });

  it("desabilita a semana anterior quando não pode voltar", async () => {
    const aoVoltar = jest.fn();
    await comTema(
      <DayStrip
        days={dias}
        onSelect={jest.fn()}
        onPrevious={aoVoltar}
        onNext={jest.fn()}
        canGoBack={false}
      />,
    );

    const setaAnterior = screen.getByRole("button", { name: "Semana anterior" });
    expect(setaAnterior).toBeDisabled();

    await fireEvent.press(setaAnterior);

    expect(aoVoltar).not.toHaveBeenCalled();
  });
});
