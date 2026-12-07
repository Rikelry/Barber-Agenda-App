import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Checkbox } from "@/view/components/checkbox/Checkbox";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Checkbox", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo e expõe papel de caixa de seleção", async () => {
    await comTema(
      <Checkbox
        checked={false}
        label="Aceito os termos"
        onCheckedChange={jest.fn()}
      />,
    );

    expect(screen.getByRole("checkbox")).toBeTruthy();
    expect(screen.getByText("Aceito os termos")).toBeTruthy();
  });

  it("avisa o novo valor ao ser marcada", async () => {
    const aoMudar = jest.fn();
    await comTema(
      <Checkbox checked={false} label="Aceito" onCheckedChange={aoMudar} />,
    );

    await fireEvent.press(screen.getByRole("checkbox"));

    expect(aoMudar).toHaveBeenCalledWith(true);
  });

  it("não dispara onCheckedChange quando está desabilitada", async () => {
    const aoMudar = jest.fn();
    await comTema(
      <Checkbox
        checked={false}
        label="Aceito"
        onCheckedChange={aoMudar}
        disabled
      />,
    );

    const caixa = screen.getByRole("checkbox");
    expect(caixa).toBeDisabled();

    await fireEvent.press(caixa);

    expect(aoMudar).not.toHaveBeenCalled();
  });
});
