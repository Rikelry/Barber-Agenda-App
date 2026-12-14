import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { BarbershopFields } from "@/view/components/barbershopFields/BarbershopFields";
import type { BarbershopFieldsValues } from "@/view/components/barbershopFields/BarbershopFields";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const VAZIO: BarbershopFieldsValues = {
  name: "",
  phone: "",
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

describe("BarbershopFields", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra as seções e os campos essenciais", async () => {
    await comTema(
      <BarbershopFields values={VAZIO} errors={{}} onChange={jest.fn()} />,
    );

    expect(
      screen.getByRole("header", { name: "INFORMAÇÕES GERAIS" }),
    ).toBeTruthy();
    expect(screen.getByRole("header", { name: "ENDEREÇO" })).toBeTruthy();
    expect(screen.getByLabelText("Nome da barbearia")).toBeTruthy();
    expect(screen.getByLabelText("Telefone comercial")).toBeTruthy();
    expect(screen.getByLabelText("CEP")).toBeTruthy();
    expect(screen.getByLabelText("Bairro")).toBeTruthy();
  });

  it("digitar em um campo avisa quem escuta com o nome do campo", async () => {
    const aoMudar = jest.fn();
    await comTema(
      <BarbershopFields values={VAZIO} errors={{}} onChange={aoMudar} />,
    );

    await fireEvent.changeText(
      screen.getByLabelText("Telefone comercial"),
      "(11) 99999-0000",
    );

    expect(aoMudar).toHaveBeenCalledWith("phone", "(11) 99999-0000");
  });

  it("o CEP sai mascarado, só com números e no máximo 8 dígitos (issue #46)", async () => {
    const aoMudar = jest.fn();
    await comTema(
      <BarbershopFields values={{ ...VAZIO, cep: "01311000" }} errors={{}} onChange={aoMudar} />,
    );

    const cep = screen.getByLabelText("CEP");
    expect(cep.props.value).toBe("01311-000");
    expect(cep.props.maxLength).toBe(9);

    await fireEvent.changeText(cep, "abc013110009");
    expect(aoMudar).toHaveBeenCalledWith("cep", "01311-000");
  });

  it("mostra a mensagem de erro do campo", async () => {
    await comTema(
      <BarbershopFields
        values={VAZIO}
        errors={{ cep: "CEP inválido" }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText("CEP inválido")).toBeTruthy();
  });
});
