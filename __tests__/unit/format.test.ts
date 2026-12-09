import { describe, expect, it } from "@jest/globals";

import { formatPhone, maskPhone, PHONE_MASK_MAX_LENGTH } from "@/view/components/format";

describe("maskPhone", () => {
  it("formata enquanto a pessoa digita", () => {
    expect(maskPhone("")).toBe("");
    expect(maskPhone("8")).toBe("(8");
    expect(maskPhone("86")).toBe("(86");
    expect(maskPhone("869")).toBe("(86) 9");
    expect(maskPhone("869999")).toBe("(86) 9999");
    expect(maskPhone("8699990")).toBe("(86) 9999-0");
  });

  it("usa 4 + 4 dígitos com 10 e 5 + 4 com 11", () => {
    expect(maskPhone("8633330000")).toBe("(86) 3333-0000");
    expect(maskPhone("86999990000")).toBe("(86) 99999-0000");
    expect(maskPhone("86999990000")).toHaveLength(PHONE_MASK_MAX_LENGTH);
  });

  it("ignora letras e símbolos colados", () => {
    expect(maskPhone("tel: (86) 9.9999-0000 ")).toBe("(86) 99999-0000");
  });

  it("descarta o +55 colado na frente", () => {
    expect(maskPhone("+55 86 99999-0000")).toBe("(86) 99999-0000");
  });

  it("bloqueia o que passar de 11 dígitos", () => {
    expect(maskPhone("869999900001234")).toBe("(86) 99999-0000");
    expect(maskPhone("(86) 99999-00001")).toBe("(86) 99999-0000");
  });

  it("apagar o último dígito não deixa separador sobrando", () => {
    expect(maskPhone("(86) 9")).toBe("(86) 9");
    expect(maskPhone("(86) ")).toBe("(86");
    expect(maskPhone("(86) 9999-")).toBe("(86) 9999");
  });

  it("abre formatado o telefone salvo só com dígitos", () => {
    expect(maskPhone("86999990000")).toBe(formatPhone("86999990000"));
  });
});

describe("formatPhone", () => {
  it("usa 5 + 4 dígitos com 11 e 4 + 4 com 10", () => {
    expect(formatPhone("86999990000")).toBe("(86) 99999-0000");
    expect(formatPhone("8633330000")).toBe("(86) 3333-0000");
  });

  it("devolve o texto original quando não tem 10 nem 11 dígitos", () => {
    expect(formatPhone("123")).toBe("123");
    expect(formatPhone("")).toBe("");
  });
});
