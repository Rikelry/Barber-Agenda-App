import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { OpenBadge, StatusBadge } from "@/view/components/statusBadge";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("StatusBadge", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra 'Pendente' para o status pendente", async () => {
    await comTema(<StatusBadge status="pending" />);
    expect(screen.getByText("Pendente")).toBeTruthy();
  });

  it("mostra 'Confirmado' no formato pílula", async () => {
    await comTema(<StatusBadge status="confirmed" pill />);
    expect(screen.getByText("Confirmado")).toBeTruthy();
  });

  it("mostra 'Fechada' no selo da barbearia quando está fechada", async () => {
    await comTema(<OpenBadge open={false} />);
    expect(screen.getByText("Fechada")).toBeTruthy();
  });
});
