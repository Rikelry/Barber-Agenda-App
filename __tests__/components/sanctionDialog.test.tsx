import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { RadioOption } from "@/view/components/radioGroup";
import {
  SanctionDialog,
  type SanctionActionOption,
} from "@/view/components/sanctionDialog";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const DIRETRIZES: RadioOption<string>[] = [
  { value: "spam", label: "Spam" },
  { value: "improprio", label: "Conteúdo impróprio" },
];

const ACAO_AVISO: SanctionActionOption<string> = {
  value: "aviso",
  label: "Dar aviso",
  confirmLabel: "Enviar aviso",
  description: "O dono recebe um aviso.",
  destructive: false,
  requiresGuideline: true,
};

const ACAO_BANIR: SanctionActionOption<string> = {
  value: "banir",
  label: "Banir",
  confirmLabel: "Banir barbearia",
  description: "A barbearia sai do app.",
  destructive: true,
  requiresGuideline: true,
};

const ACAO_REATIVAR: SanctionActionOption<string> = {
  value: "reativar",
  label: "Reativar",
  confirmLabel: "Reativar barbearia",
  description: "A barbearia volta a aparecer.",
  destructive: false,
  requiresGuideline: false,
};

const propsBase = () => ({
  visible: true,
  barbershopName: "Central",
  actions: [ACAO_AVISO, ACAO_BANIR],
  action: null as string | null,
  guidelines: DIRETRIZES,
  guideline: null as string | null,
  guidelineError: null as string | null,
  message: "",
  messageError: null as string | null,
  messageMaxLength: 300,
  sending: false,
  onSelectAction: jest.fn(),
  onSelectGuideline: jest.fn(),
  onChangeMessage: jest.fn(),
  onDismiss: jest.fn(),
  onConfirm: jest.fn(),
});

describe("SanctionDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sem ação escolhida, o Confirmar fica 'Confirmar' e desabilitado", async () => {
    await comTema(<SanctionDialog {...propsBase()} />);

    expect(screen.getByText("Central")).toBeTruthy();
    const confirmar = screen.getByRole("button", { name: "Confirmar" });
    expect(confirmar.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText("Ação da moderação")).toBeTruthy();
  });

  it("com ação escolhida, usa o rótulo da ação e a descrição no texto de apoio", async () => {
    await comTema(<SanctionDialog {...propsBase()} action="aviso" />);

    expect(screen.getByText("Central: O dono recebe um aviso.")).toBeTruthy();
    const confirmar = screen.getByRole("button", { name: "Enviar aviso Central" });
    expect(confirmar.props.accessibilityState).toMatchObject({ disabled: false });
  });

  it("com ação destrutiva, usa o rótulo e a descrição da ação", async () => {
    await comTema(<SanctionDialog {...propsBase()} action="banir" />);

    expect(screen.getByText("Central: A barbearia sai do app.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Banir barbearia Central" })).toBeTruthy();
  });

  it("com uma única ação, o grupo 'Ação da moderação' não aparece", async () => {
    await comTema(
      <SanctionDialog {...propsBase()} actions={[ACAO_REATIVAR]} action="reativar" />,
    );

    expect(screen.queryByLabelText("Ação da moderação")).toBeNull();
    expect(screen.queryByLabelText("Diretriz violada")).toBeNull();
    expect(screen.getByLabelText("Mensagem para o dono (opcional)")).toBeTruthy();
  });

  it("quando a ação pede diretriz, mostra o grupo 'Diretriz violada' e o campo obrigatório", async () => {
    await comTema(<SanctionDialog {...propsBase()} action="aviso" />);

    expect(screen.getByLabelText("Diretriz violada")).toBeTruthy();
    expect(screen.getByLabelText("Mensagem para o dono")).toBeTruthy();
  });

  it("mostra o erro da diretriz quando informado e nada quando ausente", async () => {
    await comTema(
      <SanctionDialog {...propsBase()} action="aviso" guidelineError="Escolha a diretriz." />,
    );

    expect(screen.getByText("Escolha a diretriz.")).toBeTruthy();

    await screen.unmount();

    await comTema(<SanctionDialog {...propsBase()} action="aviso" />);

    expect(screen.queryByText("Escolha a diretriz.")).toBeNull();
  });

  it("mostra o erro da mensagem quando informado e o contador quando ausente", async () => {
    await comTema(
      <SanctionDialog {...propsBase()} action="aviso" messageError="Escreva a mensagem." />,
    );

    expect(screen.getByText("Escreva a mensagem.")).toBeTruthy();

    await screen.unmount();

    await comTema(<SanctionDialog {...propsBase()} action="aviso" />);

    expect(screen.queryByText("Escreva a mensagem.")).toBeNull();
    expect(screen.getByText("0/300")).toBeTruthy();
  });

  it("enviando, o Confirmar vira 'Enviando...' e tudo fica desabilitado", async () => {
    await comTema(<SanctionDialog {...propsBase()} action="aviso" sending />);

    expect(screen.getByText("Enviando...")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Enviar aviso Central" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    expect(
      screen.getByRole("button", { name: "Cancelar" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });

  it("fora do envio, o Confirmar mostra a ação e o Cancelar fica habilitado", async () => {
    await comTema(<SanctionDialog {...propsBase()} action="aviso" />);

    expect(screen.getByText("Enviar aviso")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Cancelar" }).props.accessibilityState,
    ).toMatchObject({ disabled: false });
  });

  it("dispara os callbacks ao confirmar, cancelar, digitar e escolher opções", async () => {
    const props = propsBase();
    await comTema(<SanctionDialog {...props} action="aviso" />);

    await fireEvent.press(screen.getByRole("button", { name: "Enviar aviso Central" }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onDismiss).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText("Mensagem para o dono"), "Olá, dono!");
    expect(props.onChangeMessage).toHaveBeenCalledWith("Olá, dono!");

    await fireEvent.press(screen.getByRole("radio", { name: "Spam" }));
    expect(props.onSelectGuideline).toHaveBeenCalledWith("spam");

    await fireEvent.press(screen.getByRole("radio", { name: "Banir" }));
    expect(props.onSelectAction).toHaveBeenCalledWith("banir");
  });
});
