import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { GoogleTokenVerifier } from "@/infra/services/GoogleTokenVerifier";

// O OAuth2Client chamaria a rede do Google para validar a assinatura. O mock troca a validação
// por um payload controlado, deixando testar só a tradução de erros do serviço.
const mockGetPayload = jest.fn((): unknown => ({ sub: "sub-1" }));
const mockVerifyIdToken = jest.fn(
  (..._args: unknown[]): Promise<unknown> => Promise.resolve({ getPayload: () => mockGetPayload() }),
);

jest.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken(...args: unknown[]) {
      return mockVerifyIdToken(...args);
    }
  },
}));

beforeEach(() => {
  mockVerifyIdToken.mockReset();
  mockVerifyIdToken.mockImplementation(() => Promise.resolve({ getPayload: () => mockGetPayload() }));
  mockGetPayload.mockReset();
  mockGetPayload.mockImplementation(() => ({ sub: "sub-1" }));
});

describe("GoogleTokenVerifier", () => {
  it("devolve os dados da conta quando o token é válido", async () => {
    mockGetPayload.mockReturnValueOnce({
      sub: "123",
      email: "ana@exemplo.com",
      email_verified: true,
      name: "Ana",
      given_name: "Ana",
      family_name: "Silva",
      picture: "https://img/ana.png",
    });

    await expect(new GoogleTokenVerifier().verificar("token")).resolves.toEqual({
      sub: "123",
      email: "ana@exemplo.com",
      emailVerified: true,
      name: "Ana",
      givenName: "Ana",
      familyName: "Silva",
      picture: "https://img/ana.png",
    });
  });

  it("assume valores neutros quando o Google não envia todos os campos", async () => {
    mockGetPayload.mockReturnValueOnce({ sub: "123" });

    await expect(new GoogleTokenVerifier().verificar("token")).resolves.toEqual({
      sub: "123",
      email: null,
      emailVerified: false,
      name: null,
      givenName: null,
      familyName: null,
      picture: null,
    });
  });

  it("recusa quando o token não tem payload (401 INVALID_GOOGLE_TOKEN)", async () => {
    mockGetPayload.mockReturnValueOnce(null);

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_GOOGLE_TOKEN",
    });
  });

  it("devolve 503 quando o Google está indisponível por código de rede", async () => {
    mockVerifyIdToken.mockRejectedValueOnce({ code: "ENOTFOUND" });

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 503,
      code: "GOOGLE_UNAVAILABLE",
    });
  });

  it("devolve 503 quando o Google responde erro de servidor (5xx)", async () => {
    mockVerifyIdToken.mockRejectedValueOnce({ response: { status: 503 } });

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 503,
      code: "GOOGLE_UNAVAILABLE",
    });
  });

  it("devolve 503 quando a falha é de rede pela mensagem", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error("fetch failed"));

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 503,
      code: "GOOGLE_UNAVAILABLE",
    });
  });

  it("devolve 401 em falhas que não são de indisponibilidade", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error("invalid signature"));

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_GOOGLE_TOKEN",
    });
  });

  it("devolve 401 quando o erro lançado nem é objeto", async () => {
    mockVerifyIdToken.mockRejectedValueOnce("erro cru");

    await expect(new GoogleTokenVerifier().verificar("token")).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_GOOGLE_TOKEN",
    });
  });
});
