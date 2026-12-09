import { describe, expect, it } from "@jest/globals";
import type { Express } from "express";
import request from "supertest";

// As variáveis de ambiente precisam existir antes do primeiro require do app do servidor:
// src/infra/database/supabase.ts falha rápido quando SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY
// não estão definidas, e o segredo do JWT é lido no carregamento dos módulos do servidor.
process.env.SUPABASE_URL = "https://exemplo.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-de-servico-de-teste";
process.env.JWT_SECRET = "segredo-de-teste";

const app = require("@/infra/http/app").default as Express;

describe("app do servidor Express", () => {
  it("monta as rotas sob /api/v1 e responde 404 em JSON para rota inexistente", async () => {
    const resposta = await request(app).get("/api/v1/rota-que-nao-existe");

    expect(resposta.status).toBe(404);
    expect(resposta.body).toEqual({
      error: "NOT_FOUND",
      message: "Rota GET /api/v1/rota-que-nao-existe não encontrada.",
    });
  });

  it("também responde 404 em JSON fora de /api/v1", async () => {
    const resposta = await request(app).post("/qualquer-coisa");

    expect(resposta.status).toBe(404);
    expect(resposta.body.error).toBe("NOT_FOUND");
  });
});
