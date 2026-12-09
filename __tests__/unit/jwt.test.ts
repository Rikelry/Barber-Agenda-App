import { afterEach, describe, expect, it, jest } from "@jest/globals";

import type { IJwtPayload } from "@/infra/utils/jwt";

type ModuloJwt = typeof import("@/infra/utils/jwt");

/**
 * O segredo e o tempo de expiração são lidos no carregamento do módulo, então
 * cada teste recarrega o módulo com o JWT_SECRET/JWT_EXPIRES_IN do cenário.
 */
const carregar = (segredo: string, expira?: string): ModuloJwt => {
  process.env.JWT_SECRET = segredo;
  if (expira === undefined) delete process.env.JWT_EXPIRES_IN;
  else process.env.JWT_EXPIRES_IN = expira;
  jest.resetModules();
  return require("@/infra/utils/jwt") as ModuloJwt;
};

const PAYLOAD: IJwtPayload = {
  id: "u1",
  email: "lucas@mail.com",
  role: "cliente",
  roles: ["cliente"],
};

describe("jwt", () => {
  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
  });

  it("assina um token e o verifica devolvendo o payload", () => {
    const { assinarToken, verificarToken } = carregar("segredo-de-teste");
    const token = assinarToken(PAYLOAD);
    expect(typeof token).toBe("string");
    expect(verificarToken(token)).toMatchObject(PAYLOAD);
  });

  it("não aceita um token assinado com outro segredo", () => {
    const emissor = carregar("segredo-emissor");
    const token = emissor.assinarToken(PAYLOAD);
    const validador = carregar("segredo-validador");
    expect(() => validador.verificarToken(token)).toThrow();
  });

  it("não aceita um texto que não é token", () => {
    const { verificarToken } = carregar("segredo-de-teste");
    expect(() => verificarToken("isso-nao-e-um-jwt")).toThrow();
  });

  it("assina com o tempo de expiração configurado", () => {
    const { assinarToken, verificarToken } = carregar("segredo-de-teste", "2h");
    const token = assinarToken(PAYLOAD);
    expect(verificarToken(token)).toMatchObject({ id: "u1" });
  });
});
