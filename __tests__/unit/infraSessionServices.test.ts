import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import type { Session } from "@/model/entities/session";
import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import { SecureSessionStorageService } from "@/infra/services/secureSessionStorageService";

// O SecureStore é um módulo nativo do aparelho; no teste ele é trocado por funções controladas.
const mockGetItem = jest.fn<() => Promise<string | null>>();
const mockSetItem = jest.fn<() => Promise<void>>();
const mockDeleteItem = jest.fn<() => Promise<void>>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: (...args: unknown[]) => mockGetItem(...(args as [])),
  setItemAsync: (...args: unknown[]) => mockSetItem(...(args as [])),
  deleteItemAsync: (...args: unknown[]) => mockDeleteItem(...(args as [])),
}));

const sessao: Session = {
  token: "tok-1",
  roles: ["cliente"],
  user: {
    id: "u-1",
    name: "Ana",
    phone: "11999999999",
    email: "ana@exemplo.com",
    avatarUrl: null,
    memberSince: new Date("2025-03-10T12:00:00.000Z"),
  },
};

describe("MemoryAuthSessionService", () => {
  it("guarda e devolve token e sessão", () => {
    const service = new MemoryAuthSessionService();

    service.setSession(sessao);

    expect(service.getToken()).toBe("tok-1");
    expect(service.getSession()).toBe(sessao);
  });

  it("zerar o token apaga também a sessão", () => {
    const service = new MemoryAuthSessionService();
    service.setSession(sessao);

    service.setToken(null);

    expect(service.getToken()).toBeNull();
    expect(service.getSession()).toBeNull();
  });

  it("expira a sessão e avisa os ouvintes", () => {
    const service = new MemoryAuthSessionService();
    service.setSession(sessao);
    const ouvinte = jest.fn();
    service.onExpired(ouvinte);

    service.expire();

    expect(service.getSession()).toBeNull();
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it("expirar sem sessão não avisa ninguém", () => {
    const service = new MemoryAuthSessionService();
    const ouvinte = jest.fn();
    service.onExpired(ouvinte);

    service.expire();

    expect(ouvinte).not.toHaveBeenCalled();
  });

  it("o ouvinte removido não é mais avisado", () => {
    const service = new MemoryAuthSessionService();
    service.setSession(sessao);
    const ouvinte = jest.fn();
    const remover = service.onExpired(ouvinte);

    remover();
    service.expire();

    expect(ouvinte).not.toHaveBeenCalled();
  });
});

describe("SecureSessionStorageService (aparelho)", () => {
  beforeEach(() => {
    mockGetItem.mockReset();
    mockSetItem.mockReset();
    mockDeleteItem.mockReset();
  });

  it("devolve null quando não há nada guardado", async () => {
    mockGetItem.mockResolvedValueOnce(null);

    await expect(new SecureSessionStorageService().load()).resolves.toBeNull();
  });

  it("devolve null quando o conteúdo guardado é inválido (JSON quebrado)", async () => {
    mockGetItem.mockResolvedValueOnce("{nao-e-json");

    await expect(new SecureSessionStorageService().load()).resolves.toBeNull();
  });

  it("devolve null quando falta o token", async () => {
    mockGetItem.mockResolvedValueOnce(JSON.stringify({ roles: [], user: { id: "u-1" } }));

    await expect(new SecureSessionStorageService().load()).resolves.toBeNull();
  });

  it("devolve null quando falta o id do usuário", async () => {
    mockGetItem.mockResolvedValueOnce(JSON.stringify({ token: "tok", roles: [], user: {} }));

    await expect(new SecureSessionStorageService().load()).resolves.toBeNull();
  });

  it("devolve a sessão convertendo memberSince para Date", async () => {
    mockGetItem.mockResolvedValueOnce(
      JSON.stringify({ ...sessao, user: { ...sessao.user, memberSince: "2025-03-10T12:00:00.000Z" } }),
    );

    const carregada = await new SecureSessionStorageService().load();

    expect(carregada?.token).toBe("tok-1");
    expect(carregada?.user.memberSince).toBeInstanceOf(Date);
    expect(carregada?.user.memberSince.toISOString()).toBe("2025-03-10T12:00:00.000Z");
  });

  it("guarda a sessão serializando memberSince como texto", async () => {
    mockSetItem.mockResolvedValueOnce(undefined);

    await new SecureSessionStorageService().save(sessao);

    expect(mockSetItem).toHaveBeenCalledTimes(1);
    const [chave, valor] = mockSetItem.mock.calls[0] as unknown as [string, string];
    expect(chave).toBe("barberagenda.sessao");
    expect(JSON.parse(valor).user.memberSince).toBe("2025-03-10T12:00:00.000Z");
  });

  it("apagar (null) remove o conteúdo guardado", async () => {
    mockDeleteItem.mockResolvedValueOnce(undefined);

    await new SecureSessionStorageService().save(null);

    expect(mockDeleteItem).toHaveBeenCalledTimes(1);
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it("não quebra se o armazenamento falhar ao guardar", async () => {
    mockSetItem.mockRejectedValueOnce(new Error("sem espaço"));

    await expect(new SecureSessionStorageService().save(sessao)).resolves.toBeUndefined();
  });
});
