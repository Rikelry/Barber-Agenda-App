import { describe, expect, it } from "@jest/globals";

import { maskPrice, PRICE_MASK_MAX_LENGTH } from "@/view/components/format";

describe("maskPrice", () => {
  it("entra pelos centavos enquanto a pessoa digita", () => {
    expect(maskPrice("")).toBe("");
    expect(maskPrice("8")).toBe("0,08");
    expect(maskPrice("80")).toBe("0,80");
    expect(maskPrice("800")).toBe("8,00");
    expect(maskPrice("8000")).toBe("80,00");
  });

  it("põe ponto de milhar", () => {
    expect(maskPrice("123450")).toBe("1.234,50");
    expect(maskPrice("9999999")).toBe("99.999,99");
    expect(maskPrice("9999999")).toHaveLength(PRICE_MASK_MAX_LENGTH);
  });

  it("apagar tira o último dígito", () => {
    expect(maskPrice("80,0")).toBe("8,00");
    expect(maskPrice("0,0")).toBe("");
  });

  it("ignora letras e símbolos e bloqueia acima de 7 dígitos", () => {
    expect(maskPrice("R$ 80,00")).toBe("80,00");
    expect(maskPrice("99.999,991")).toBe("99.999,99");
  });

  it("abre igual o valor salvo do serviço", () => {
    expect(maskPrice("50,00")).toBe("50,00");
    expect(maskPrice("1234,00")).toBe("1.234,00");
  });
});
