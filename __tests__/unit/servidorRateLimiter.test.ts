import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import type { RequestHandler } from "express";
import request from "supertest";

const VARIAVEIS = ["RATE_LIMIT_AUTH_MAX", "RATE_LIMIT_API_MAX"];

/** Recarrega o módulo para que os limites sejam lidos com o ambiente atual. */
const carregar = () => {
  jest.resetModules();
  return require("@/infra/http/middlewares/rateLimiter") as typeof import("@/infra/http/middlewares/rateLimiter");
};

const appComLimiter = (limiter: RequestHandler) => {
  const app = express();
  app.use(limiter);
  app.get("/", (_req, res) => {
    res.status(200).json({ ok: true });
  });
  return app;
};

const ambienteOriginal: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const variavel of VARIAVEIS) {
    ambienteOriginal[variavel] = process.env[variavel];
    delete process.env[variavel];
  }
});

afterEach(() => {
  for (const variavel of VARIAVEIS) {
    if (ambienteOriginal[variavel] === undefined) delete process.env[variavel];
    else process.env[variavel] = ambienteOriginal[variavel];
  }
});

describe("rateLimiter", () => {
  it("usa os limites padrão quando as variáveis de ambiente não existem", async () => {
    const { apiLimiter } = carregar();
    const r = await request(appComLimiter(apiLimiter)).get("/");

    expect(r.status).toBe(200);
  });

  it("usa o limite configurado e bloqueia com 429 ao exceder", async () => {
    process.env.RATE_LIMIT_AUTH_MAX = "2";
    const { authLimiter } = carregar();
    const app = appComLimiter(authLimiter);

    const primeira = await request(app).get("/");
    const segunda = await request(app).get("/");
    const terceira = await request(app).get("/");

    expect(primeira.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(terceira.status).toBe(429);
    expect(terceira.body.error).toBe("TOO_MANY_REQUESTS");
    expect(terceira.body.message).toBe("Muitas tentativas. Tente novamente em 15 minutos.");
  });

  it("ignora um valor não numérico e usa o padrão", async () => {
    process.env.RATE_LIMIT_API_MAX = "abc";
    const { apiLimiter } = carregar();
    const r = await request(appComLimiter(apiLimiter)).get("/");

    expect(r.status).toBe(200);
  });

  it("ignora um valor menor ou igual a zero e usa o padrão", async () => {
    process.env.RATE_LIMIT_AUTH_MAX = "0";
    const { authLimiter } = carregar();

    const resposta = await request(appComLimiter(authLimiter)).get("/");

    // Padrão é 10 por 15 minutos: uma única requisição passa.
    expect(resposta.status).toBe(200);
  });
});
