import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import {
  ModerationNotice,
  type ModerationNoticeProps,
} from "@/view/components/moderationNotice";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const CASOS_DE_TITULO: [ModerationNoticeProps["status"], string][] = [
  ["pendente", "Barbearia em análise"],
  ["rejeitada", "Barbearia não aprovada"],
  ["bloqueada", "Barbearia bloqueada"],
  ["banida", "Barbearia banida"],
  ["aviso", "Aviso da equipe"],
];

describe("ModerationNotice", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(CASOS_DE_TITULO)("mostra o título do status %s", async (status, titulo) => {
    await comTema(<ModerationNotice status={status} />);

    expect(screen.getByText(titulo)).toBeTruthy();
  });

  it("expõe o contêiner como summary com título, motivo e descrição no rótulo", async () => {
    await comTema(
      <ModerationNotice status="rejeitada" reason="Falta CNPJ" description="Texto do admin" />,
    );

    const aviso = screen.getByLabelText("Barbearia não aprovada. Motivo: Falta CNPJ. Texto do admin");

    expect(aviso.props.accessibilityRole).toBe("summary");
    expect(aviso.props.accessible).toBe(true);
    expect(screen.getByText("Motivo: Falta CNPJ")).toBeTruthy();
    expect(screen.getByText("Texto do admin")).toBeTruthy();
  });

  it("no status pendente não mostra a linha de motivo, mesmo com reason", async () => {
    await comTema(<ModerationNotice status="pendente" reason="Qualquer coisa" />);

    expect(screen.queryByText(/^Motivo:/)).toBeNull();
    expect(
      screen.getByText(
        "Ela ainda não aparece para os clientes. Enquanto isso, configure serviços, horários e equipe.",
      ),
    ).toBeTruthy();
  });

  it("no status rejeitada mostra 'Motivo: <reason>'", async () => {
    await comTema(<ModerationNotice status="rejeitada" reason="Falta CNPJ" />);

    expect(screen.getByText("Motivo: Falta CNPJ")).toBeTruthy();
  });

  it("no status rejeitada sem motivo não mostra a linha de motivo", async () => {
    await comTema(<ModerationNotice status="rejeitada" />);

    expect(screen.queryByText(/^Motivo:/)).toBeNull();
  });

  it("no status aviso mostra 'Diretriz: <reason>' e não 'Motivo:'", async () => {
    await comTema(<ModerationNotice status="aviso" reason="Não divulgue preços" />);

    expect(screen.getByText("Diretriz: Não divulgue preços")).toBeTruthy();
    expect(screen.queryByText(/^Motivo:/)).toBeNull();
  });

  it("usa a description informada e a padrão quando ausente", async () => {
    await comTema(<ModerationNotice status="bloqueada" description="Visão do administrador" />);

    expect(screen.getByText("Visão do administrador")).toBeTruthy();

    await screen.unmount();

    await comTema(<ModerationNotice status="bloqueada" />);

    expect(
      screen.getByText(
        "Ela não aparece para os clientes nem recebe agendamentos. Corrija o problema e responda o e-mail da equipe para pedir a reativação.",
      ),
    ).toBeTruthy();
  });

  it("mostra 'Editar barbearia' e dispara onEdit quando pode editar", async () => {
    const aoEditar = jest.fn();
    await comTema(<ModerationNotice status="pendente" onEdit={aoEditar} />);

    const botao = screen.getByRole("button", { name: "Editar barbearia" });

    await fireEvent.press(botao);

    expect(aoEditar).toHaveBeenCalledTimes(1);
  });

  it("no status banida não mostra 'Editar barbearia', mesmo com onEdit", async () => {
    await comTema(<ModerationNotice status="banida" onEdit={jest.fn()} />);

    expect(screen.queryByRole("button", { name: "Editar barbearia" })).toBeNull();
  });

  it("não mostra 'Editar barbearia' quando onEdit é omitido", async () => {
    await comTema(<ModerationNotice status="aviso" />);

    expect(screen.queryByRole("button", { name: "Editar barbearia" })).toBeNull();
  });
});
