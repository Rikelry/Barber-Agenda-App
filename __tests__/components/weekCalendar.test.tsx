// jest.mock do IconButton: isola os botões de navegação (dependência interna) para o
// teste exercitar diretamente onPrevious/onNext e o estado desabilitado da seta.
jest.mock("@/view/components/iconButton", () => {
  const { Pressable } = require("react-native");
  return {
    IconButton: (props: {
      accessibilityLabel: string;
      disabled?: boolean;
      onPress?: () => void;
    }) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel}
        accessibilityState={{ disabled: Boolean(props.disabled) }}
        disabled={props.disabled}
        onPress={props.onPress}
      />
    ),
  };
});

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { DesignSystemProvider } from "@/view/components/themeProvider";
import { WeekCalendar, type WeekCalendarDay } from "@/view/components/weekCalendar";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const DIAS: WeekCalendarDay[] = [
  {
    iso: "2026-11-16",
    weekday: "S",
    fullLabel: "segunda-feira, 16 de novembro de 2026",
    day: 16,
    selected: false,
    today: false,
    disabled: false,
  },
  {
    iso: "2026-11-17",
    weekday: "T",
    fullLabel: "terça-feira, 17 de novembro de 2026",
    day: 17,
    selected: true,
    today: true,
    disabled: false,
  },
  {
    iso: "2026-11-18",
    weekday: "Q",
    fullLabel: "quarta-feira, 18 de novembro de 2026",
    day: 18,
    selected: false,
    today: false,
    disabled: true,
  },
];

describe("WeekCalendar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o mês e seleciona o dia ao toque", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <WeekCalendar
        monthLabel="Novembro 2026"
        days={DIAS}
        canGoBack
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        onSelect={aoSelecionar}
      />,
    );

    expect(screen.getByRole("header", { name: "Novembro 2026" })).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText("segunda-feira, 16 de novembro de 2026"),
    );

    expect(aoSelecionar).toHaveBeenCalledWith("2026-11-16");
  });

  it("não seleciona um dia indisponível", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <WeekCalendar
        monthLabel="Novembro 2026"
        days={DIAS}
        canGoBack
        onPrevious={jest.fn()}
        onNext={jest.fn()}
        onSelect={aoSelecionar}
      />,
    );

    await fireEvent.press(
      screen.getByLabelText("quarta-feira, 18 de novembro de 2026"),
    );

    expect(aoSelecionar).not.toHaveBeenCalled();
  });

  it("desabilita 'Semana anterior' quando não pode voltar", async () => {
    const aoVoltar = jest.fn();
    await comTema(
      <WeekCalendar
        monthLabel="Novembro 2026"
        days={DIAS}
        canGoBack={false}
        onPrevious={aoVoltar}
        onNext={jest.fn()}
        onSelect={jest.fn()}
      />,
    );

    const setaAnterior = screen.getByRole("button", { name: "Semana anterior" });
    expect(setaAnterior).toBeDisabled();

    await fireEvent.press(setaAnterior);

    expect(aoVoltar).not.toHaveBeenCalled();
  });
});
