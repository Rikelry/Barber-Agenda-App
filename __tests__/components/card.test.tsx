import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Card } from "@/view/components/card/Card";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography/Typography";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("Card", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renderiza o conteúdo informado", async () => {
    await comTema(
      <Card>
        <Typography>Serviço: Corte</Typography>
      </Card>,
    );

    expect(screen.getByText("Serviço: Corte")).toBeTruthy();
  });

  it("expõe papel de botão e dispara onPress quando clicável", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <Card onPress={aoPressionar}>
        <Typography>Agendar</Typography>
      </Card>,
    );

    await fireEvent.press(screen.getByRole("button"));

    expect(aoPressionar).toHaveBeenCalledTimes(1);
  });

  it("não vira botão quando está desabilitado", async () => {
    const aoPressionar = jest.fn();
    await comTema(
      <Card onPress={aoPressionar} disabled>
        <Typography>Agendar</Typography>
      </Card>,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(aoPressionar).not.toHaveBeenCalled();
  });
});
