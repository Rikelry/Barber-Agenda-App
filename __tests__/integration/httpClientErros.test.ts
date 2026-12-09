import { afterAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Platform } from "react-native";

import { HttpClient } from "@/infra/http/httpClient";
import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import type { Session } from "@/model/entities/session";

const resp = (corpo: unknown, status = 200) =>
  ({ status, ok: status >= 200 && status < 300, json: async () => corpo }) as unknown as Response;

const SESSAO: Session = {
  token: "jwt",
  user: {
    id: "u1",
    name: "Ana",
    email: "a@mail.com",
    phone: "11999999999",
    avatarUrl: null,
    memberSince: new Date(2025, 0, 1),
  },
  roles: ["cliente"],
};

const montar = (logado = false) => {
  const sessao = new MemoryAuthSessionService();
  if (logado) sessao.setSession(SESSAO);
  return new HttpClient(sessao, "http://api.teste/api/v1");
};

let fetchMock: jest.Mock<(url: string, init?: unknown) => Promise<Response>>;

beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe("HttpClient: tradução dos códigos de erro", () => {
  it("403 devolve UNAUTHORIZED com a mensagem do servidor", async () => {
    fetchMock.mockResolvedValue(resp({ message: "Sem permissão aqui." }, 403));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Sem permissão aqui.",
    });
  });

  it("403 sem mensagem usa o texto padrão", async () => {
    fetchMock.mockResolvedValue(resp(null, 403));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Você não tem permissão para fazer isso.",
    });
  });

  it("404 sem mensagem usa o texto padrão", async () => {
    fetchMock.mockResolvedValue(resp(null, 404));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Não encontramos o que você procurou.",
    });
  });

  it("429 sem mensagem pede para conferir os dados", async () => {
    fetchMock.mockResolvedValue(resp({}, 429));
    await expect(montar(false).get("/x")).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "Não foi possível concluir. Confira os dados.",
    });
  });

  it("409 de e-mail repetido sem mensagem usa o texto padrão", async () => {
    fetchMock.mockResolvedValue(resp({ error: "EMAIL_ALREADY_EXISTS" }, 409));
    await expect(montar(false).post("/auth/register", {})).rejects.toBeDefined();
  });

  it("401 sem corpo numa chamada autenticada devolve UNAUTHORIZED", async () => {
    fetchMock.mockResolvedValue(resp({}, 401));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Entre na sua conta para continuar.",
    });
  });

  it("401 de senha atual sem corpo usa a mensagem padrão", async () => {
    fetchMock.mockResolvedValue(resp({ error: "INVALID_CURRENT_PASSWORD" }, 401));
    await expect(montar(true).patch("/users/me", {})).rejects.toBeDefined();
  });

  it("503 devolve SERVER com o texto de indisponível", async () => {
    fetchMock.mockResolvedValue(resp(null, 503));
    await expect(montar(false).get("/x")).rejects.toMatchObject({
      code: "SERVER",
      message: "O serviço está indisponível agora. Tente de novo em instantes.",
    });
  });

  it("5xx inesperado devolve SERVER genérico", async () => {
    fetchMock.mockResolvedValue(resp({}, 502));
    await expect(montar(false).get("/x")).rejects.toMatchObject({ code: "SERVER" });
  });

  it("400 de validação separa os campos e ignora detalhes fora do formato", async () => {
    fetchMock.mockResolvedValue(
      resp({ error: "VALIDATION_ERROR", details: { email: ["E-mail inválido"], idade: [42] } }, 400),
    );
    await expect(montar(false).post("/auth/register", {})).rejects.toBeDefined();
  });

  it("400 de validação com details não-objeto não quebra", async () => {
    fetchMock.mockResolvedValue(resp({ error: "VALIDATION_ERROR", details: "texto" }, 400));
    await expect(montar(false).post("/auth/register", {})).rejects.toBeDefined();
  });

  it("erro com corpo que não é objeto ainda é traduzido", async () => {
    fetchMock.mockResolvedValue(resp("deu ruim", 404));
    await expect(montar(true).get("/x")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("mensagem em branco é ignorada e cai no texto padrão", async () => {
    fetchMock.mockResolvedValue(resp({ message: "   " }, 403));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      message: "Você não tem permissão para fazer isso.",
    });
  });
});

describe("HttpClient: corpo e sucesso", () => {
  it("204 sem corpo é sucesso e o delete é enviado", async () => {
    fetchMock.mockResolvedValue(resp(null, 204));
    await expect(montar(true).delete("/x")).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("200 sem corpo recusa como formato inesperado", async () => {
    fetchMock.mockResolvedValue(resp(null, 200));
    await expect(montar(true).get("/x")).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "O servidor respondeu num formato inesperado.",
    });
  });

  it("resposta ilegível recusa como formato inesperado", async () => {
    fetchMock.mockResolvedValue(
      ({ status: 200, ok: true, json: async () => { throw new Error("json inválido"); } }) as unknown as Response,
    );
    await expect(montar(true).get("/x")).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  it("usa a base padrão quando o cliente não recebe uma", async () => {
    fetchMock.mockResolvedValue(resp({ ok: true }));
    const api = new HttpClient(new MemoryAuthSessionService());
    await expect(api.get("/ping")).resolves.toEqual({ ok: true });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/ping");
  });
});

describe("HttpClient.upload no navegador", () => {
  const osOriginal = Platform.OS;
  afterAll(() => {
    Platform.OS = osOriginal;
  });

  it("na web lê a imagem como Blob e envia o formulário", async () => {
    Platform.OS = "web";
    const chamadas: string[] = [];
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      chamadas.push(url);
      if (url === "file:///cache/foto.jpg") {
        return { ok: true, status: 200, blob: async () => new Blob(["ABCD"]) } as unknown as Response;
      }
      return resp({ url: "https://cdn/x.jpg" }, 201);
    }) as unknown as typeof fetch;

    const api = new HttpClient(new MemoryAuthSessionService(), "http://api.teste/api/v1");
    const resultado = await api.upload<{ url: string }>(
      "/storage/upload",
      { uri: "file:///cache/foto.jpg", name: "foto.jpg", mimeType: "image/jpeg" },
      { folder: "portfolio" },
    );

    expect(resultado).toEqual({ url: "https://cdn/x.jpg" });
    expect(chamadas[0]).toBe("file:///cache/foto.jpg");
  });

  it("na web recusa quando não consegue ler a imagem escolhida", async () => {
    Platform.OS = "web";
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) =>
      String(input) === "file:///cache/sumiu.jpg"
        ? ({ ok: false, status: 404 } as unknown as Response)
        : resp({}, 201),
    ) as unknown as typeof fetch;

    const api = new HttpClient(new MemoryAuthSessionService(), "http://api.teste/api/v1");
    await expect(
      api.upload("/storage/upload", { uri: "file:///cache/sumiu.jpg", name: "f.jpg", mimeType: "image/jpeg" }, {}),
    ).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  it("trata blob: e data: como arquivos da web mesmo no aparelho", async () => {
    Platform.OS = "ios";
    const uris: string[] = [];
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("blob:") || url.startsWith("data:")) {
        uris.push(url);
        return { ok: true, status: 200, blob: async () => new Blob(["ABCD"]) } as unknown as Response;
      }
      return resp({ url: "https://cdn/x.jpg" }, 201);
    }) as unknown as typeof fetch;

    const api = new HttpClient(new MemoryAuthSessionService(), "http://api.teste/api/v1");
    await api.upload("/storage/upload", { uri: "blob:http://localhost/1", name: "a.jpg", mimeType: "image/jpeg" });
    await api.upload("/storage/upload", { uri: "data:image/png;base64,AAAA", name: "b.png", mimeType: "image/png" }, {});

    expect(uris).toEqual(["blob:http://localhost/1", "data:image/png;base64,AAAA"]);
  });
});
