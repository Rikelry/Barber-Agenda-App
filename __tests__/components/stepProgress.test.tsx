import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { StepProgress } from "@/view/components/stepProgress/StepProgress";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("StepProgress", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o texto do passo atual", async () => {
    await comTema(<StepProgress current={1} total={3} />);

    expect(screen.getByText("Passo 1 de 3")).toBeTruthy();
  });

  it("expõe a barra de progresso com o valor atual", async () => {
    await comTema(<StepProgress current={2} total={3} />);

    const barra = screen.getByRole("progressbar", { name: "Passo 2 de 3" });
    expect(barra).toHaveAccessibilityValue({ now: 2, min: 1, max: 3 });
  });
});
