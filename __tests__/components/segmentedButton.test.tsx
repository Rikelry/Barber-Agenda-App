import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { SegmentedButton } from "@/view/components/segmentedButton/SegmentedButton";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const SEGMENTOS = [
  { value: "manha", label: "Manhã" },
  { value: "tarde", label: "Tarde" },
  { value: "noite", label: "Noite" },
];

describe("SegmentedButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra os segmentos e marca o selecionado", async () => {
    await comTema(
      <SegmentedButton
        accessibilityLabel="Período"
        segments={SEGMENTOS}
        selected="manha"
        onSelect={jest.fn()}
      />,
    );

    expect(screen.getByRole("radio", { name: "Tarde" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Manhã" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Tarde" })).not.toBeChecked();
  });

  it("avisa o segmento escolhido ao toque", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <SegmentedButton
        accessibilityLabel="Período"
        segments={SEGMENTOS}
        selected="manha"
        onSelect={aoSelecionar}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Tarde" }));

    expect(aoSelecionar).toHaveBeenCalledWith("tarde");
  });

  it("não avisa ao tocar no segmento já selecionado", async () => {
    const aoSelecionar = jest.fn();
    await comTema(
      <SegmentedButton
        accessibilityLabel="Período"
        segments={SEGMENTOS}
        selected="manha"
        onSelect={aoSelecionar}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Manhã" }));

    expect(aoSelecionar).not.toHaveBeenCalled();
  });
});
