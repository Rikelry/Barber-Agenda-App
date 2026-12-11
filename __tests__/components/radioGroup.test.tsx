import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { ReportDialog } from "@/view/components/barbershopDetail";
import { RadioGroup } from "@/view/components/radioGroup";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) => render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const OPCOES = [
  { value: "assedio", label: "Bullying ou assédio" },
  { value: "outro", label: "Outro" },
] as const;

describe("RadioGroup", () => {
  it("é um radiogroup com uma opção marcada e avisa a escolhida", async () => {
    const aoEscolher = jest.fn();
    await comTema(
      <RadioGroup accessibilityLabel="Motivo" options={[...OPCOES]} selected="assedio" onSelect={aoEscolher} />,
    );

    // O grupo não é "accessible" (esconderia as opções do leitor de tela): só leva o papel e o rótulo.
    expect(screen.getByLabelText("Motivo").props.accessibilityRole).toBe("radiogroup");
    expect(screen.getByRole("radio", { name: "Bullying ou assédio" }).props.accessibilityState).toEqual({
      checked: true,
      disabled: false,
    });
    await fireEvent.press(screen.getByRole("radio", { name: "Outro" }));
    expect(aoEscolher).toHaveBeenCalledWith("outro");
  });

  it("mostra o erro abaixo das opções", async () => {
    await comTema(
      <RadioGroup accessibilityLabel="Motivo" options={[...OPCOES]} selected={null} onSelect={jest.fn()} errorText="Escolha o motivo." />,
    );
    expect(screen.getByText("Escolha o motivo.")).toBeTruthy();
  });
});

describe("ReportDialog", () => {
  const props = {
    visible: true,
    barbershopName: "Central",
    reasons: [...OPCOES],
    reasonError: null,
    description: "",
    descriptionError: null,
    descriptionMaxLength: 300,
    sending: false,
    onSelectReason: jest.fn(),
    onChangeDescription: jest.fn(),
    onDismiss: jest.fn(),
    onSubmit: jest.fn(),
  };

  it("sem motivo, Enviar fica desabilitado e o relato não aparece", async () => {
    await comTema(<ReportDialog {...props} reason={null} showDescription={false} />);
    expect(screen.getByRole("button", { name: "Enviar denúncia" }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByLabelText("Conte o que aconteceu")).toBeNull();
  });

  it("com Outro, mostra o campo do relato", async () => {
    await comTema(<ReportDialog {...props} reason="outro" showDescription />);
    expect(screen.getByLabelText("Conte o que aconteceu")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Enviar denúncia" }).props.accessibilityState).toMatchObject({ disabled: false });
  });
});
