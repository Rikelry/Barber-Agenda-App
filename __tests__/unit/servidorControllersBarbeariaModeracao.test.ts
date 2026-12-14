import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";

import type { Role } from "@/infra/utils/jwt";

// O JWT_SECRET é lido no carregamento do módulo: precisa existir antes do primeiro require do servidor.
process.env.JWT_SECRET = "segredo-de-teste";

const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken, verificarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { BarbeariaController } = require("@/infra/http/controllers/BarbeariaController") as typeof import("@/infra/http/controllers/BarbeariaController");

/** jest.fn tipado como assíncrono — sem isso o tipo inferido seria `never`. */
const mockAsync = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();

const instanciar = <T>(Ctor: new (...args: never[]) => T, deps: unknown[]): T => new Ctor(...(deps as never[]));

const bearer = (roles: Role[] = ["owner"], id = "u1") =>
  `Bearer ${assinarToken({ id, email: "a@b.com", role: roles[0]!, roles })}`;

/** App mínimo: corpo JSON, as rotas do cenário e o errorHandler que traduz os erros. */
const appDe = (montar: (app: express.Express) => void) => {
  const app = express();
  app.use(express.json());
  montar(app);
  app.use(errorHandler);
  return app;
};

/**
 * Injeta `req.usuario` a partir do Bearer, sem os middlewares de token: assim os branches internos
 * de 401 do controller (quando não há usuário) continuam sendo exercitados.
 */
const comUsuario = (app: express.Express) =>
  app.use((q, _s, n) => {
    const header = q.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
      Object.assign(q, { usuario: verificarToken(header.replace("Bearer ", "")) });
    }
    n();
  });

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("barbearia: moderação e listagem com escopo (branches do controller)", () => {
  const criarUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync(), executarComResumo: mockAsync(), executarDoOwner: mockAsync() };
  const buscarUC = { executar: mockAsync() };
  const atualizarUC = { executar: mockAsync() };
  const emAnaliseUC = { executar: mockAsync() };
  const moderarUC = { executar: mockAsync() };

  const controller = instanciar(BarbeariaController, [criarUC, listarUC, buscarUC, atualizarUC, emAnaliseUC, moderarUC]);

  it("lista as barbearias do owner quando ?scope=mine com usuário", async () => {
    listarUC.executarDoOwner.mockResolvedValue([{ id: "b1" }]);
    const app = appDe((a) => {
      comUsuario(a);
      a.get("/barbershops", (q, s, n) => controller.listar(q, s, n));
    });

    const r = await request(app).get("/barbershops").query({ scope: "mine" }).set("Authorization", bearer(["owner"], "u1"));
    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "b1" }]);
    expect(listarUC.executarDoOwner).toHaveBeenCalledWith("u1");
  });

  it("responde 401 em ?scope=mine sem usuário", async () => {
    const app = appDe((a) => a.get("/barbershops", (q, s, n) => controller.listar(q, s, n)));

    const r = await request(app).get("/barbershops").query({ scope: "mine" });
    expect(r.status).toBe(401);
  });

  it("lista todas e com resumo conforme os query params", async () => {
    listarUC.executar.mockResolvedValue([{ id: "b1" }]);
    listarUC.executarComResumo.mockResolvedValue([{ id: "b1", servicos: [] }]);
    const app = appDe((a) => a.get("/barbershops", (q, s, n) => controller.listar(q, s, n)));

    const todas = await request(app).get("/barbershops");
    expect(todas.status).toBe(200);
    expect(listarUC.executar).toHaveBeenCalled();

    const comResumo = await request(app).get("/barbershops").query({ include: "resumo" });
    expect(comResumo.status).toBe(200);
    expect(listarUC.executarComResumo).toHaveBeenCalled();
  });

  it("lista as barbearias em análise", async () => {
    emAnaliseUC.executar.mockResolvedValue([{ id: "b1" }]);
    const app = appDe((a) => a.get("/em-analise", (q, s, n) => controller.listarEmAnalise(q, s, n)));

    const r = await request(app).get("/em-analise");
    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "b1" }]);
    expect(emAnaliseUC.executar).toHaveBeenCalled();
  });

  it("modera a barbearia com o admin logado", async () => {
    moderarUC.executar.mockResolvedValue({ id: "b1", moderationStatus: "aprovada" });
    const app = appDe((a) => {
      comUsuario(a);
      a.post("/moderar/:id", (q, s, n) => controller.moderar(q, s, n));
    });

    const body = { decisao: "aprovar" };
    const r = await request(app).post("/moderar/b1").set("Authorization", bearer(["admin"], "adm")).send(body);
    expect(r.status).toBe(200);
    expect(moderarUC.executar).toHaveBeenCalledWith("b1", "adm", body);
  });

  it("responde 401 ao moderar sem usuário", async () => {
    const app = appDe((a) => a.post("/moderar/:id", (q, s, n) => controller.moderar(q, s, n)));

    const r = await request(app).post("/moderar/b1").send({ decisao: "aprovar" });
    expect(r.status).toBe(401);
  });

  it("encaminha os erros de listar, listarEmAnalise e moderar para o errorHandler", async () => {
    listarUC.executar.mockRejectedValueOnce(new Error("x"));
    listarUC.executarComResumo.mockRejectedValueOnce(new Error("x"));
    listarUC.executarDoOwner.mockRejectedValueOnce(new Error("x"));
    emAnaliseUC.executar.mockRejectedValueOnce(new Error("x"));
    moderarUC.executar.mockRejectedValueOnce(new Error("x"));

    const app = appDe((a) => {
      comUsuario(a);
      a.get("/barbershops", (q, s, n) => controller.listar(q, s, n));
      a.get("/minhas", (q, s, n) => controller.listar(q, s, n));
      a.get("/em-analise", (q, s, n) => controller.listarEmAnalise(q, s, n));
      a.post("/moderar/:id", (q, s, n) => controller.moderar(q, s, n));
    });

    const auth = bearer(["admin"], "adm");
    const [todas, resumo, minhas, analise, moderar] = await Promise.all([
      request(app).get("/barbershops"),
      request(app).get("/barbershops").query({ include: "resumo" }),
      request(app).get("/minhas").query({ scope: "mine" }).set("Authorization", auth),
      request(app).get("/em-analise"),
      request(app).post("/moderar/b1").set("Authorization", auth).send({ decisao: "aprovar" }),
    ]);

    for (const r of [todas, resumo, minhas, analise, moderar]) {
      expect(r.status).toBe(500);
      expect(r.body.error).toBe("INTERNAL_ERROR");
    }
  });
});
