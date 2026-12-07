import { afterEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import request from "supertest";
import { z } from "zod";

import type { IJwtPayload, Role } from "@/infra/utils/jwt";

// O segredo do JWT é lido no carregamento do módulo: precisa existir antes do primeiro require do
// código do servidor (por isso o require é feito aqui, depois de definir o ambiente).
process.env.JWT_SECRET = "segredo-de-teste";

const { autenticar, autorizar } = require("@/infra/http/middlewares/autenticar") as typeof import("@/infra/http/middlewares/autenticar");
const { validate } = require("@/infra/http/middlewares/validate") as typeof import("@/infra/http/middlewares/validate");
const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { AppError } = require("@/infra/errors/AppError") as typeof import("@/infra/errors/AppError");

const tokenDe = (roles: Role[] = ["cliente"], id = "u1") =>
  assinarToken({ id, email: "a@b.com", role: roles[0]!, roles });

const responderOk: (req: Request, res: Response) => void = (_req, res) => {
  res.status(200).json({ ok: true });
};

/** App mínimo: corpo JSON, os middlewares do cenário e o errorHandler que traduz os erros. */
const appCom = (...middlewares: Array<(req: Request, res: Response, next: NextFunction) => void>) => {
  const app = express();
  app.use(express.json());
  app.use(...middlewares);
  app.use(errorHandler);
  return app;
};

/** Injeta um usuário autenticado sem passar pelo autenticar (para testar o autorizar isolado). */
const comUsuario =
  (usuario: IJwtPayload) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    req.usuario = usuario;
    next();
  };

afterEach(() => {
  jest.restoreAllMocks();
});

describe("autenticar", () => {
  it("recusa quando não vem o cabeçalho de autorização", async () => {
    const app = appCom(autenticar, responderOk);
    const resposta = await request(app).get("/privado");
    expect(resposta.status).toBe(401);
    expect(resposta.body).toEqual({ error: "UNAUTHORIZED", message: "Token de autenticação não informado." });
  });

  it("recusa um esquema que não é Bearer", async () => {
    const app = appCom(autenticar, responderOk);
    const resposta = await request(app).get("/privado").set("Authorization", "Basic abc");
    expect(resposta.status).toBe(401);
    expect(resposta.body.error).toBe("UNAUTHORIZED");
  });

  it("recusa um token inválido ou expirado", async () => {
    const app = appCom(autenticar, responderOk);
    const resposta = await request(app).get("/privado").set("Authorization", "Bearer isso-nao-e-um-jwt");
    expect(resposta.status).toBe(401);
    expect(resposta.body.error).toBe("INVALID_TOKEN");
  });

  it("deixa passar com token válido e expõe o usuário na requisição", async () => {
    const app = appCom(autenticar, (req, res) => res.status(200).json({ usuario: req.usuario }));
    const resposta = await request(app).get("/privado").set("Authorization", `Bearer ${tokenDe(["owner"], "u9")}`);
    expect(resposta.status).toBe(200);
    expect(resposta.body.usuario).toMatchObject({ id: "u9", roles: ["owner"] });
  });
});

describe("autorizar", () => {
  it("nega quando não há usuário autenticado", async () => {
    const app = appCom(autorizar("owner"), responderOk);
    const resposta = await request(app).get("/privado");
    expect(resposta.status).toBe(401);
    expect(resposta.body.error).toBe("UNAUTHORIZED");
  });

  it("nega quando o usuário não tem nenhum dos perfis permitidos", async () => {
    const app = appCom(comUsuario({ id: "u1", email: "a@b.com", role: "cliente", roles: ["cliente"] }), autorizar("owner"), responderOk);
    const resposta = await request(app).get("/privado");
    expect(resposta.status).toBe(403);
    expect(resposta.body.error).toBe("FORBIDDEN");
  });

  it("permite quando o usuário tem um dos perfis permitidos", async () => {
    const app = appCom(
      comUsuario({ id: "u1", email: "a@b.com", role: "owner", roles: ["cliente", "owner"] }),
      autorizar("owner", "profissional"),
      responderOk,
    );
    const resposta = await request(app).get("/privado");
    expect(resposta.status).toBe(200);
  });

  it("nega quando o usuário não tem lista de papéis", async () => {
    const app = appCom(comUsuario({ id: "u1", email: "a@b.com" } as IJwtPayload), autorizar("cliente"), responderOk);
    const resposta = await request(app).get("/privado");
    expect(resposta.status).toBe(403);
  });
});

describe("validate", () => {
  const schema = z.object({ name: z.string().min(2, "Nome curto").trim() });

  it("rejeita o corpo inválido com os campos e mensagens", async () => {
    const app = appCom(validate(schema), (req, res) => res.status(200).json(req.body));
    const resposta = await request(app).post("/x").send({ name: "a" });
    expect(resposta.status).toBe(400);
    expect(resposta.body.error).toBe("VALIDATION_ERROR");
    expect(resposta.body.details).toEqual({ name: ["Nome curto"] });
  });

  it("passa com o corpo válido e entrega os dados já tratados", async () => {
    const app = appCom(validate(schema), (req, res) => res.status(200).json(req.body));
    const resposta = await request(app).post("/x").send({ name: "  Ana  " });
    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ name: "Ana" });
  });
});

describe("errorHandler", () => {
  it("responde com o status, o código e a mensagem do AppError", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    const app = appCom(() => {
      throw new AppError("Deu ruim", 422, "TEAPOT");
    });
    const resposta = await request(app).get("/x");
    expect(resposta.status).toBe(422);
    expect(resposta.body).toEqual({ error: "TEAPOT", message: "Deu ruim" });
  });

  it("usa 500 e mensagem padrão para erros desconhecidos", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    const app = appCom(() => {
      throw new Error("");
    });
    const resposta = await request(app).get("/x");
    expect(resposta.status).toBe(500);
    expect(resposta.body).toEqual({ error: "INTERNAL_ERROR", message: "Erro interno do servidor." });
  });
});
