import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Snackbar } from "@/view/components/snackbar/Snackbar";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Snackbar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("não renderiza nada sem mensagem", async () => {
    await comTema(<Snackbar message={null} onDismiss={jest.fn()} />);

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("mostra a mensagem e fecha ao tocar no botão", async () => {
    const aoFechar = jest.fn();
    await comTema(<Snackbar message="Alterações salvas" onDismiss={aoFechar} />);

    expect(screen.getByText("Alterações salvas")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Fechar aviso" }));

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("some sozinha depois do tempo de exibição", async () => {
    jest.useFakeTimers();
    const aoFechar = jest.fn();
    await comTema(<Snackbar message="Alterações salvas" onDismiss={aoFechar} />);

    jest.advanceTimersByTime(4000);

    expect(aoFechar).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
