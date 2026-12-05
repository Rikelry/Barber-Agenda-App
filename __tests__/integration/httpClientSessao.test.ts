import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { HttpClient } from "@/infra/http/httpClient";
import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import type { Session } from "@/model/entities/session";

let fetchMock: jest.Mock<(url: string, init: unknown) => Promise<Response>>;
const resposta = (corpo: unknown, status = 200) =>
  ({ status, ok: status >= 200 && status < 300, json: async () => corpo }) as unknown as Response;

const SESSAO: Session = {
  token: "jwt",
  user: { id: "u1", name: "Lucas", email: "l@mail.com", phone: "11999999999", avatarUrl: null, memberSince: new Date() },
  roles: ["cliente"],
};

const montar = (logado: boolean) => {
  const sessao = new MemoryAuthSessionService();
  if (logado) sessao.setSession(SESSAO);
  const avisos = jest.fn();
  sessao.onExpired(avisos);
  return { sessao, avisos, api: new HttpClient(sessao, "http://api.teste/api/v1") };
};

beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe("HttpClient e a sessão expirada", () => {
  it("401 numa chamada com token encerra a sessão e avisa uma vez só", async () => {
    const { sessao, avisos, api } = montar(true);
    fetchMock.mockResolvedValue(resposta({ error: "INVALID_TOKEN", message: "Token inválido ou expirado." }, 401));
    await expect(api.get("/users/me")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.get("/agendamentos")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(sessao.getSession()).toBeNull();
    expect(avisos).toHaveBeenCalledTimes(1);
  });

  it("senha errada no login (401 sem token) não é sessão expirada", async () => {
    const { avisos, api } = montar(false);
    fetchMock.mockResolvedValue(resposta({ error: "INVALID_CREDENTIALS", message: "E-mail ou senha inválidos." }, 401));
    await expect(api.post("/auth/login", { email: "a@b.com", password: "x" })).rejects.toMatchObject({
      message: "E-mail ou senha inválidos.",
    });
    expect(avisos).not.toHaveBeenCalled();
  });

  it("senha atual errada (logado) também não encerra a sessão", async () => {
    const { sessao, avisos, api } = montar(true);
    fetchMock.mockResolvedValue(resposta({ error: "INVALID_CURRENT_PASSWORD", message: "Senha atual incorreta." }, 401));
    await expect(api.patch("/users/me", { currentPassword: "x", newPassword: "senhaNova123" })).rejects.toBeDefined();
    expect(avisos).not.toHaveBeenCalled();
    expect(sessao.getSession()).not.toBeNull();
  });
});
