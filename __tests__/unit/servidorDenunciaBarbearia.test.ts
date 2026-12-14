import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";

import type { Role } from "@/infra/utils/jwt";

// O JWT_SECRET é lido no carregamento do módulo: precisa existir antes do primeiro require do servidor.
process.env.JWT_SECRET = "segredo-de-teste";

const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { BarbeariaController } = require("@/infra/http/controllers/BarbeariaController") as typeof import("@/infra/http/controllers/BarbeariaController");
const { BusinessHoursController } = require("@/infra/http/controllers/BusinessHoursController") as typeof import("@/infra/http/controllers/BusinessHoursController");
const { DenunciaBarbeariaController } = require("@/infra/http/controllers/DenunciaBarbeariaController") as typeof import("@/infra/http/controllers/DenunciaBarbeariaController");
const { routerBarbershop } = require("@/infra/http/routes/barbershop.routes") as typeof import("@/infra/http/routes/barbershop.routes");

/** jest.fn tipado como assíncrono — sem isso o tipo inferido seria `never`. */
const mockAsync = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();

const instanciar = <T>(Ctor: new (...args: never[]) => T, deps: unknown[]): T => new Ctor(...(deps as never[]));

const bearer = (roles: Role[] = ["cliente"], id = "u1") =>
  `Bearer ${assinarToken({ id, email: "a@b.com", role: roles[0]!, roles })}`;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("rotas de denúncia e sanção de barbearia (issue #47)", () => {
  const denunciarUC = { executar: mockAsync() };
  const listarDenunciasUC = { executar: mockAsync() };
  const descartarUC = { executar: mockAsync() };
  const sancaoUC = { executar: mockAsync() };
  const sancionadasUC = { executar: mockAsync() };
  const buscarUC = { executar: mockAsync() };

  const barbearia = instanciar(BarbeariaController, [{}, {}, buscarUC, {}, {}, {}]);
  const horas = instanciar(BusinessHoursController, [{}, {}]);
  const denuncias = instanciar(DenunciaBarbeariaController, [
    denunciarUC,
    listarDenunciasUC,
    descartarUC,
    sancaoUC,
    sancionadasUC,
  ]);

  const app = express();
  app.use(express.json());
  app.use("/barbershops", routerBarbershop(barbearia, horas, denuncias));
  app.use(errorHandler);

  it("denunciar responde 204 e passa quem denunciou", async () => {
    denunciarUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .post("/barbershops/b1/denunciar")
      .set("Authorization", bearer(["cliente"], "c1"))
      .send({ motivo: "assedio" });
    expect(r.status).toBe(204);
    expect(denunciarUC.executar).toHaveBeenCalledWith("b1", "c1", { motivo: "assedio" });
  });

  it("denunciar valida o motivo e exige o relato com Outro", async () => {
    denunciarUC.executar.mockClear();
    const invalido = await request(app).post("/barbershops/b1/denunciar").set("Authorization", bearer()).send({ motivo: "spam" });
    expect(invalido.status).toBe(400);
    const semRelato = await request(app).post("/barbershops/b1/denunciar").set("Authorization", bearer()).send({ motivo: "outro" });
    expect(semRelato.status).toBe(400);
    const longo = await request(app)
      .post("/barbershops/b1/denunciar")
      .set("Authorization", bearer())
      .send({ motivo: "outro", descricao: "x".repeat(301) });
    expect(longo.status).toBe(400);
    expect(denunciarUC.executar).not.toHaveBeenCalled();
  });

  it("denunciar exige login", async () => {
    const r = await request(app).post("/barbershops/b1/denunciar").send({ motivo: "fraude" });
    expect(r.status).toBe(401);
  });

  it("fila de denúncias, descartar, sanções e bloqueadas são só do admin", async () => {
    for (const [metodo, caminho] of [
      ["get", "/barbershops/denuncias"],
      ["post", "/barbershops/denuncias/d1/descartar"],
      ["get", "/barbershops/sancionadas"],
      ["post", "/barbershops/b1/sancoes"],
    ] as const) {
      const r = await request(app)[metodo](caminho).set("Authorization", bearer(["cliente", "owner"])).send({});
      expect(r.status).toBe(403);
    }
  });

  it("o admin lista denúncias sem cair na rota /:id", async () => {
    listarDenunciasUC.executar.mockResolvedValue([{ id: "d1" }]);
    const r = await request(app).get("/barbershops/denuncias").set("Authorization", bearer(["cliente", "admin"]));
    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "d1" }]);
    expect(buscarUC.executar).not.toHaveBeenCalled();
  });

  it("sanção exige diretriz e mensagem, menos na reativação", async () => {
    sancaoUC.executar.mockClear();
    const semDiretriz = await request(app)
      .post("/barbershops/b1/sancoes")
      .set("Authorization", bearer(["admin"], "adm"))
      .send({ acao: "bloqueio", mensagem: "Fraude" });
    expect(semDiretriz.status).toBe(400);
    expect(sancaoUC.executar).not.toHaveBeenCalled();

    sancaoUC.executar.mockResolvedValue({ id: "b1", moderationStatus: "aprovada" });
    const reativar = await request(app)
      .post("/barbershops/b1/sancoes")
      .set("Authorization", bearer(["admin"], "adm"))
      .send({ acao: "reativacao" });
    expect(reativar.status).toBe(200);
    expect(sancaoUC.executar).toHaveBeenCalledWith("b1", "adm", { acao: "reativacao" });
  });

  it("descartar responde 204 com o admin", async () => {
    descartarUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .post("/barbershops/denuncias/d1/descartar")
      .set("Authorization", bearer(["admin"], "adm"));
    expect(r.status).toBe(204);
    expect(descartarUC.executar).toHaveBeenCalledWith("d1", "adm");
  });

  it("denunciar encaminha o erro do caso de uso para o errorHandler", async () => {
    denunciarUC.executar.mockRejectedValueOnce(new Error("x"));
    const r = await request(app)
      .post("/barbershops/b1/denunciar")
      .set("Authorization", bearer(["cliente"], "c1"))
      .send({ motivo: "assedio" });
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("listarDenuncias encaminha o erro do caso de uso para o errorHandler", async () => {
    listarDenunciasUC.executar.mockRejectedValueOnce(new Error("x"));
    const r = await request(app).get("/barbershops/denuncias").set("Authorization", bearer(["admin"], "adm"));
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("descartar encaminha o erro do caso de uso para o errorHandler", async () => {
    descartarUC.executar.mockRejectedValueOnce(new Error("x"));
    const r = await request(app)
      .post("/barbershops/denuncias/d1/descartar")
      .set("Authorization", bearer(["admin"], "adm"));
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("aplicarSancao encaminha o erro do caso de uso para o errorHandler", async () => {
    sancaoUC.executar.mockRejectedValueOnce(new Error("x"));
    const r = await request(app)
      .post("/barbershops/b1/sancoes")
      .set("Authorization", bearer(["admin"], "adm"))
      .send({ acao: "reativacao" });
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("listarSancionadas encaminha o erro do caso de uso para o errorHandler", async () => {
    sancionadasUC.executar.mockRejectedValueOnce(new Error("x"));
    const r = await request(app).get("/barbershops/sancionadas").set("Authorization", bearer(["admin"], "adm"));
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });
});
