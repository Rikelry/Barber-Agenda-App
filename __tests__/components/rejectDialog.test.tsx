import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { RejectDialog } from "@/view/components/agenda/RejectDialog";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("RejectDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o aviso de recusa com o nome do cliente", async () => {
    await comTema(
      <RejectDialog
        clientName="Ana Souza"
        reason=""
        error={null}
        busy={false}
        onChangeReason={jest.fn()}
        onDismiss={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );

    expect(screen.getByText("Recusar pedido?")).toBeTruthy();
    expect(
      screen.getByText(/Ana Souza vai ver o pedido como recusado/),
    ).toBeTruthy();
  });

  it("dispara onConfirm ao confirmar a recusa", async () => {
    const aoConfirmar = jest.fn();
    await comTema(
      <RejectDialog
        clientName="Ana Souza"
        reason=""
        error={null}
        busy={false}
        onChangeReason={jest.fn()}
        onDismiss={jest.fn()}
        onConfirm={aoConfirmar}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Confirmar recusa" }),
    );

    expect(aoConfirmar).toHaveBeenCalledTimes(1);
  });

  it("dispara onChangeReason ao digitar o motivo", async () => {
    const aoMudarMotivo = jest.fn();
    await comTema(
      <RejectDialog
        clientName="Ana Souza"
        reason=""
        error={null}
        busy={false}
        onChangeReason={aoMudarMotivo}
        onDismiss={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );

    await fireEvent.changeText(
      screen.getByLabelText("Motivo (opcional)"),
      "Sem horário nesse dia",
    );

    expect(aoMudarMotivo).toHaveBeenCalledWith("Sem horário nesse dia");
  });
});
