import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Switch } from "@/view/components/switch/Switch";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Switch", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("avisa o novo valor ao ser ligado", async () => {
    const aoMudar = jest.fn();
    await comTema(<Switch value={false} onValueChange={aoMudar} />);

    await fireEvent.press(screen.getByRole("switch"));

    expect(aoMudar).toHaveBeenCalledWith(true);
  });

  it("marca como ligado quando value é true", async () => {
    await comTema(<Switch value onValueChange={jest.fn()} />);

    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("não dispara onValueChange quando está desabilitado", async () => {
    const aoMudar = jest.fn();
    await comTema(<Switch value={false} onValueChange={aoMudar} disabled />);

    const interruptor = screen.getByRole("switch");
    expect(interruptor).toBeDisabled();

    await fireEvent.press(interruptor);

    expect(aoMudar).not.toHaveBeenCalled();
  });
});
