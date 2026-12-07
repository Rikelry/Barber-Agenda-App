import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { DesignSystemProvider } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography/Typography";
import { lightTheme } from "@/view/theme";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Typography", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renderiza o texto informado", async () => {
    await comTema(<Typography>Olá, mundo</Typography>);

    expect(screen.getByText("Olá, mundo")).toBeTruthy();
  });

  it("aplica a cor do token informado", async () => {
    await comTema(<Typography color="primary">Título</Typography>);

    expect(screen.getByText("Título")).toHaveStyle({
      color: lightTheme.colors.primary,
    });
  });

  it("aplica o tamanho de fonte do variant", async () => {
    await comTema(<Typography variant="headlineSmall">Título</Typography>);

    expect(screen.getByText("Título")).toHaveStyle({
      fontSize: lightTheme.typography.headlineSmall.fontSize,
    });
  });
});
