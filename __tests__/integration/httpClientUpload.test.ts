import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { TextDecoder, TextEncoder } from "node:util";

import { HttpClient } from "@/infra/http/httpClient";
import { HttpImageStorageService } from "@/infra/services/httpImageStorageService";
import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import { DomainError } from "@/model/errors";

const fetchOriginal = globalThis.fetch;
const formDataOriginal = globalThis.FormData;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  globalThis.FormData = formDataOriginal;
});

describe("HttpClient.upload (compatível com expo/fetch no Android/iOS)", () => {
  it("gera um FormData aceito pelo convertFormDataAsync do Expo SDK 58", async () => {
    // Simula o FormData patcheado pelo runtime nativo do Expo (expo/src/winter/runtime.native.ts).
    const RNFormData = jest.requireActual("react-native/Libraries/Network/FormData") as { default: typeof FormData };
    const { installFormDataPatch } = jest.requireActual("expo/src/winter/FormData") as {
      installFormDataPatch: (fd: typeof FormData) => typeof FormData;
    };
    const { convertFormDataAsync } = jest.requireActual("expo/src/winter/fetch/convertFormData") as {
      convertFormDataAsync: (fd: FormData, boundary?: string) => Promise<{ body: Uint8Array; boundary: string }>;
    };

    const g = globalThis as unknown as { TextEncoder?: typeof TextEncoder; TextDecoder?: typeof TextDecoder };
    g.TextEncoder ??= TextEncoder;
    g.TextDecoder ??= TextDecoder;
    globalThis.FormData = installFormDataPatch(RNFormData.default);

    const sessao = new MemoryAuthSessionService();
    sessao.setSession({
      token: "jwt-teste",
      roles: ["profissional"],
      user: {
        id: "u1",
        name: "Alessandro",
        phone: "11999999999",
        email: "a@mail.com",
        avatarUrl: null,
        memberSince: new Date(2025, 0, 1),
      },
    });

    const bytesArquivo = new Uint8Array([65, 66, 67, 68]);
    let formRecebido: FormData | null = null;
    let headersRecebidos: Record<string, string> | undefined;

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("file://")) {
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => bytesArquivo.buffer,
        } as unknown as Response;
      }
      formRecebido = init?.body as FormData;
      headersRecebidos = init?.headers as Record<string, string>;
      return {
        ok: true,
        status: 201,
        json: async () => ({ url: "https://cdn.teste/portfolio/foto.jpg" }),
      } as unknown as Response;
    }) as typeof fetch;

    const storage = new HttpImageStorageService(new HttpClient(sessao, "http://api.teste/api/v1"));
    const url = await storage.upload(
      { uri: "file:///cache/foto.jpg", mimeType: "image/jpeg", name: "foto.jpg" },
      "portfolio",
    );

    expect(url).toBe("https://cdn.teste/portfolio/foto.jpg");
    expect(headersRecebidos?.Authorization).toBe("Bearer jwt-teste");
    expect(headersRecebidos?.["Content-Type"]).toBeUndefined();
    expect(formRecebido).not.toBeNull();

    // Prova real: o conversor nativo do expo/fetch serializa o FormData sem lançar
    // "Unsupported FormDataPart implementation" e inclui pasta, nome, mimeType e bytes.
    const { body } = await convertFormDataAsync(formRecebido!, "----BoundaryTeste");
    const multipartTexto = new TextDecoder().decode(body);
    expect(multipartTexto).toContain('name="folder"');
    expect(multipartTexto).toContain("portfolio");
    expect(multipartTexto).toContain('name="file"; filename="foto.jpg"');
    expect(multipartTexto).toContain("content-type: image/jpeg");
    expect(multipartTexto).toContain("ABCD");
  });

  it("retorna erro legível quando o arquivo local não puder ser lido", async () => {
    const sessao = new MemoryAuthSessionService();
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 404 }) as unknown as Response) as typeof fetch;

    const storage = new HttpImageStorageService(new HttpClient(sessao, "http://api.teste/api/v1"));
    await expect(
      storage.upload({ uri: "file:///cache/sumiu.jpg", mimeType: "image/jpeg", name: "foto.jpg" }, "portfolio"),
    ).rejects.toThrow(DomainError);
  });
});
