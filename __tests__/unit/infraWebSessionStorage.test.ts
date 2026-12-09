import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import type { Session } from "@/model/entities/session";
import { SecureSessionStorageService } from "@/infra/services/secureSessionStorageService";

// Na web não existe SecureStore: a sessão vai para o localStorage do navegador. O mock de
// react-native fixa a plataforma em "web" e o SecureStore não chega a ser usado.
jest.mock("react-native", () => ({
  Platform: { OS: "web", select: (opcoes: Record<string, unknown>) => opcoes.web },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const CHAVE = "barberagenda.sessao";

const criarLocalStorageFake = () => {
  const dados = new Map<string, string>();
  return {
    dados,
    getItem: jest.fn((chave: string) => dados.get(chave) ?? null),
    setItem: jest.fn((chave: string, valor: string) => {
      dados.set(chave, valor);
    }),
    removeItem: jest.fn((chave: string) => {
      dados.delete(chave);
    }),
  };
};

const sessao: Session = {
  token: "tok-web",
  roles: ["cliente"],
  user: {
    id: "u-web",
    name: "Ana",
    phone: "11999999999",
    email: "ana@exemplo.com",
    avatarUrl: null,
    memberSince: new Date("2025-03-10T12:00:00.000Z"),
  },
};

let armazenamento: ReturnType<typeof criarLocalStorageFake>;

beforeEach(() => {
  armazenamento = criarLocalStorageFake();
  (globalThis as unknown as { localStorage?: unknown }).localStorage = armazenamento;
});

describe("SecureSessionStorageService (web)", () => {
  it("devolve null quando o navegador não tem nada guardado", async () => {
    await expect(new SecureSessionStorageService().load()).resolves.toBeNull();
  });

  it("lê a sessão guardada no localStorage convertendo memberSince", async () => {
    armazenamento.setItem(
      CHAVE,
      JSON.stringify({ ...sessao, user: { ...sessao.user, memberSince: "2025-03-10T12:00:00.000Z" } }),
    );

    const carregada = await new SecureSessionStorageService().load();

    expect(carregada?.token).toBe("tok-web");
    expect(carregada?.user.memberSince).toBeInstanceOf(Date);
  });

  it("grava a sessão no localStorage", async () => {
    await new SecureSessionStorageService().save(sessao);

    expect(armazenamento.setItem).toHaveBeenCalledTimes(1);
    expect(armazenamento.getItem(CHAVE)).toContain("tok-web");
  });

  it("apagar (null) remove a chave do localStorage", async () => {
    armazenamento.setItem(CHAVE, "algo");

    await new SecureSessionStorageService().save(null);

    expect(armazenamento.removeItem).toHaveBeenCalledWith(CHAVE);
    expect(armazenamento.getItem(CHAVE)).toBeNull();
  });
});
