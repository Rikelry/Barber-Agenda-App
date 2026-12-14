import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";

import type { Role } from "@/infra/utils/jwt";

// O JWT_SECRET é lido no carregamento do módulo: precisa existir antes do primeiro require do servidor.
process.env.JWT_SECRET = "segredo-de-teste";

const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { AppError } = require("@/infra/errors/AppError") as typeof import("@/infra/errors/AppError");
const { BarbeariaController } = require("@/infra/http/controllers/BarbeariaController") as typeof import("@/infra/http/controllers/BarbeariaController");
const { BusinessHoursController } = require("@/infra/http/controllers/BusinessHoursController") as typeof import("@/infra/http/controllers/BusinessHoursController");
const { ProfissionalController } = require("@/infra/http/controllers/ProfissionalController") as typeof import("@/infra/http/controllers/ProfissionalController");
const { ServicoController } = require("@/infra/http/controllers/ServicoController") as typeof import("@/infra/http/controllers/ServicoController");
const { routerBarbershop } = require("@/infra/http/routes/barbershop.routes") as typeof import("@/infra/http/routes/barbershop.routes");
const { routerProfissional } = require("@/infra/http/routes/professional.routes") as typeof import("@/infra/http/routes/professional.routes");
const { routerProfissionalMe } = require("@/infra/http/routes/professional-me.routes") as typeof import("@/infra/http/routes/professional-me.routes");
const { routerServico } = require("@/infra/http/routes/service.routes") as typeof import("@/infra/http/routes/service.routes");

const UUID = "123e4567-e89b-42d3-a456-426614174000";

/** jest.fn tipado como assíncrono — sem isso o tipo inferido seria `never`. */
const mockAsync = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();

/** Cria o controller com dependências falsas (casos de uso / repositórios) sem repetir os tipos. */
const instanciar = <T>(Ctor: new (...args: never[]) => T, deps: unknown[]): T => new Ctor(...(deps as never[]));

const tokenDe = (roles: Role[] = ["cliente"], id = "u1") =>
  assinarToken({ id, email: "a@b.com", role: roles[0]!, roles });

const bearer = (roles?: Role[], id?: string) => `Bearer ${tokenDe(roles, id)}`;

/** App mínimo: corpo JSON, as rotas do cenário e o errorHandler que traduz os erros. */
const appDe = (montar: (app: express.Express) => void) => {
  const app = express();
  app.use(express.json());
  montar(app);
  app.use(errorHandler);
  return app;
};

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("rotas de barbearia e horários de funcionamento", () => {
  const criarUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync(), executarComResumo: mockAsync() };
  const buscarUC = { executar: mockAsync() };
  const atualizarUC = { executar: mockAsync() };
  const barbearia = instanciar(BarbeariaController, [criarUC, listarUC, buscarUC, atualizarUC]);

  const criarHorarioUC = { executar: mockAsync() };
  const listarHorariosUC = { executar: mockAsync() };
  const horas = instanciar(BusinessHoursController, [criarHorarioUC, listarHorariosUC]);

  const app = appDe((a) => a.use("/barbershops", routerBarbershop(barbearia, horas)));

  it("cria uma barbearia e responde 201", async () => {
    criarUC.executar.mockResolvedValue({ id: "b1", name: "Barbearia X" });
    const r = await request(app)
      .post("/barbershops")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Barbearia X", address: "Rua Um, 123", phone: "11999999999" });

    expect(r.status).toBe(201);
    expect(criarUC.executar).toHaveBeenCalledWith(expect.objectContaining({ ownerId: "o1" }));
  });

  it("recusa criar uma barbearia com corpo inválido", async () => {
    const r = await request(app).post("/barbershops").set("Authorization", bearer()).send({ name: "ab" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });

  it("lista as barbearias", async () => {
    listarUC.executar.mockResolvedValue([{ id: "b1" }]);
    const r = await request(app).get("/barbershops").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listarUC.executar).toHaveBeenCalled();
  });

  it("lista as barbearias com resumo quando ?include=resumo", async () => {
    listarUC.executarComResumo.mockResolvedValue([{ id: "b1", servicos: [] }]);
    const r = await request(app).get("/barbershops").query({ include: "resumo" }).set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listarUC.executarComResumo).toHaveBeenCalled();
  });

  it("busca uma barbearia por id", async () => {
    buscarUC.executar.mockResolvedValue({ id: "b1" });
    const r = await request(app).get("/barbershops/b1").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(buscarUC.executar).toHaveBeenCalledWith("b1", { id: "u1", roles: ["cliente"] });
  });

  it("encaminha o erro do caso de uso para o errorHandler", async () => {
    buscarUC.executar.mockRejectedValue(new AppError("Barbearia não encontrada.", 404, "BARBERSHOP_NOT_FOUND"));
    const r = await request(app).get("/barbershops/b9").set("Authorization", bearer());

    expect(r.status).toBe(404);
    expect(r.body.error).toBe("BARBERSHOP_NOT_FOUND");
  });

  it("atualiza uma barbearia", async () => {
    atualizarUC.executar.mockResolvedValue({ id: "b1", name: "Nova" });
    const r = await request(app)
      .patch("/barbershops/b1")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Nova" });

    expect(r.status).toBe(200);
    expect(atualizarUC.executar).toHaveBeenCalledWith("b1", "o1", expect.objectContaining({ name: "Nova" }));
  });

  it("cadastra um horário de funcionamento", async () => {
    criarHorarioUC.executar.mockResolvedValue({ id: "h1" });
    const r = await request(app)
      .post("/barbershops/b1/hours")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ barbershopId: UUID, dayOfWeek: 1, openTime: "09:00", closeTime: "18:00" });

    expect(r.status).toBe(201);
    expect(criarHorarioUC.executar).toHaveBeenCalledWith(expect.objectContaining({ ownerId: "o1" }));
  });

  it("lista os horários de funcionamento", async () => {
    listarHorariosUC.executar.mockResolvedValue([{ id: "h1" }]);
    const r = await request(app).get("/barbershops/b1/hours").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listarHorariosUC.executar).toHaveBeenCalledWith("b1");
  });

  it("encaminha os erros das listagens para o errorHandler", async () => {
    const erro = new Error("falha inesperada");
    listarUC.executar.mockRejectedValueOnce(erro);
    listarHorariosUC.executar.mockRejectedValueOnce(erro);

    const [barbearias, horarios] = await Promise.all([
      request(app).get("/barbershops").set("Authorization", bearer()),
      request(app).get("/barbershops/b1/hours").set("Authorization", bearer()),
    ]);

    expect(barbearias.status).toBe(500);
    expect(barbearias.body.error).toBe("INTERNAL_ERROR");
    expect(horarios.status).toBe(500);
    expect(horarios.body.error).toBe("INTERNAL_ERROR");
  });

  it("responde 401 sem usuário em criar/atualizar barbearia e horário", async () => {
    const a = appDe((x) => {
      x.post("/b", (q, s, n) => barbearia.criar(q, s, n));
      x.patch("/b", (q, s, n) => barbearia.atualizar(q, s, n));
      x.post("/h", (q, s, n) => horas.criar(q, s, n));
    });

    const respostas = await Promise.all([
      request(a).post("/b").send({}),
      request(a).patch("/b").send({}),
      request(a).post("/h").send({}),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe("rotas de profissional", () => {
  const cadastrarUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync() };
  const buscarUC = { executar: mockAsync() };
  const atualizarUC = { executar: mockAsync() };
  const removerUC = { executar: mockAsync() };
  const tornarSeUC = { executar: mockAsync() };
  const buscarMeuUC = { executar: mockAsync(), listar: mockAsync() };

  const controller = instanciar(ProfissionalController, [
    cadastrarUC,
    listarUC,
    buscarUC,
    atualizarUC,
    removerUC,
    tornarSeUC,
    buscarMeuUC,
  ]);

  const app = appDe((a) => {
    a.use("/barbershops/:barbershopId/professionals", routerProfissional(controller));
    a.use("/professionals", routerProfissionalMe(controller));
  });

  it("cadastra um profissional e responde 201", async () => {
    cadastrarUC.executar.mockResolvedValue({ id: "p1" });
    const r = await request(app)
      .post("/barbershops/b1/professionals")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Prof", email: "p@b.com", phone: "11999999999" });

    expect(r.status).toBe(201);
    expect(cadastrarUC.executar).toHaveBeenCalledWith(expect.objectContaining({ barbershopId: "b1", ownerId: "o1" }));
  });

  it("o owner se torna profissional da própria barbearia", async () => {
    tornarSeUC.executar.mockResolvedValue({ id: "p1" });
    const r = await request(app)
      .post("/barbershops/b1/professionals/me")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ specialty: "Corte" });

    expect(r.status).toBe(201);
    expect(tornarSeUC.executar).toHaveBeenCalledWith(expect.objectContaining({ barbershopId: "b1", ownerId: "o1" }));
  });

  it("lista os profissionais da barbearia", async () => {
    listarUC.executar.mockResolvedValue([{ id: "p1" }]);
    const r = await request(app).get("/barbershops/b1/professionals").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listarUC.executar).toHaveBeenCalledWith("b1");
  });

  it("busca um profissional por id", async () => {
    buscarUC.executar.mockResolvedValue({ id: "p1" });
    const r = await request(app).get("/barbershops/b1/professionals/p1").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(buscarUC.executar).toHaveBeenCalledWith("b1", "p1");
  });

  it("atualiza um profissional", async () => {
    atualizarUC.executar.mockResolvedValue({ id: "p1", name: "Novo" });
    const r = await request(app)
      .patch("/barbershops/b1/professionals/p1")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Novo" });

    expect(r.status).toBe(200);
    expect(atualizarUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ barbershopId: "b1", professionalId: "p1", ownerId: "o1" }),
    );
  });

  it("remove um profissional e responde 204", async () => {
    removerUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .delete("/barbershops/b1/professionals/p1")
      .set("Authorization", bearer(["owner"], "o1"));

    expect(r.status).toBe(204);
    expect(removerUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ barbershopId: "b1", professionalId: "p1", ownerId: "o1" }),
    );
  });

  it("busca o vínculo do próprio usuário", async () => {
    buscarMeuUC.executar.mockResolvedValue({ id: "p1", barbershopId: "b1" });
    const r = await request(app)
      .get("/professionals/me")
      .query({ barbershopId: "b1" })
      .set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(200);
    expect(buscarMeuUC.executar).toHaveBeenCalledWith("u1", "b1");
  });

  it("lista os vínculos do próprio usuário", async () => {
    buscarMeuUC.listar.mockResolvedValue([{ id: "p1" }]);
    const r = await request(app).get("/professionals/me/vinculos").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ vinculos: [{ id: "p1" }] });
  });

  it("encaminha os erros de listagem e busca para o errorHandler", async () => {
    const erro = new Error("falha inesperada");
    listarUC.executar.mockRejectedValueOnce(erro);
    buscarUC.executar.mockRejectedValueOnce(erro);

    const [lista, busca] = await Promise.all([
      request(app).get("/barbershops/b1/professionals").set("Authorization", bearer()),
      request(app).get("/barbershops/b1/professionals/p1").set("Authorization", bearer()),
    ]);

    expect(lista.status).toBe(500);
    expect(lista.body.error).toBe("INTERNAL_ERROR");
    expect(busca.status).toBe(500);
    expect(busca.body.error).toBe("INTERNAL_ERROR");
  });

  it("busca o vínculo do usuário sem informar a barbearia", async () => {
    buscarMeuUC.executar.mockResolvedValue({ id: "p1" });
    const r = await request(app).get("/professionals/me").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(200);
    expect(buscarMeuUC.executar).toHaveBeenCalledWith("u1", undefined);
  });

  it("responde 401 sem usuário em todas as rotas protegidas de profissional", async () => {
    const a = appDe((x) => {
      x.post("/cadastrar", (q, s, n) => controller.cadastrar(q, s, n));
      x.post("/me", (q, s, n) => controller.tornarSeProfissional(q, s, n));
      x.get("/me", (q, s, n) => controller.buscarMeuProfissional(q, s, n));
      x.get("/vinculos", (q, s, n) => controller.listarMeusVinculos(q, s, n));
      x.patch("/p1", (q, s, n) => controller.atualizar(q, s, n));
      x.delete("/p1", (q, s, n) => controller.remover(q, s, n));
    });

    const respostas = await Promise.all([
      request(a).post("/cadastrar").send({}),
      request(a).post("/me").send({}),
      request(a).get("/me"),
      request(a).get("/vinculos"),
      request(a).patch("/p1").send({}),
      request(a).delete("/p1"),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe("rotas de serviço", () => {
  const cadastrarUC = { executar: mockAsync() };
  const atualizarUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync() };

  const controller = instanciar(ServicoController, [cadastrarUC, atualizarUC, listarUC]);
  const app = appDe((a) => a.use("/barbershops/:barbershopId/services", routerServico(controller)));

  it("cadastra um serviço e responde 201", async () => {
    cadastrarUC.executar.mockResolvedValue({ id: "s1" });
    const r = await request(app)
      .post("/barbershops/b1/services")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Corte", durationMinutes: 30, price: 50 });

    expect(r.status).toBe(201);
    expect(cadastrarUC.executar).toHaveBeenCalledWith(expect.objectContaining({ barbershopId: "b1", ownerId: "o1" }));
  });

  it("recusa um serviço com preço negativo", async () => {
    const r = await request(app)
      .post("/barbershops/b1/services")
      .set("Authorization", bearer())
      .send({ name: "Corte", durationMinutes: 30, price: -1 });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });

  it("atualiza um serviço", async () => {
    atualizarUC.executar.mockResolvedValue({ id: "s1", name: "Corte Novo" });
    const r = await request(app)
      .patch("/barbershops/b1/services/s1")
      .set("Authorization", bearer(["owner"], "o1"))
      .send({ name: "Corte Novo" });

    expect(r.status).toBe(200);
    expect(atualizarUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ barbershopId: "b1", serviceId: "s1", ownerId: "o1" }),
    );
  });

  it("lista os serviços da barbearia", async () => {
    listarUC.executar.mockResolvedValue([{ id: "s1" }]);
    const r = await request(app).get("/barbershops/b1/services").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listarUC.executar).toHaveBeenCalledWith("b1");
  });

  it("encaminha o erro da listagem de serviços para o errorHandler", async () => {
    listarUC.executar.mockRejectedValueOnce(new Error("falha inesperada"));
    const r = await request(app).get("/barbershops/b1/services").set("Authorization", bearer());

    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("responde 401 sem usuário em cadastrar/atualizar serviço", async () => {
    const a = appDe((x) => {
      x.post("/novo", (q, s, n) => controller.cadastrar(q, s, n));
      x.patch("/s1", (q, s, n) => controller.atualizar(q, s, n));
    });

    const respostas = await Promise.all([
      request(a).post("/novo").send({}),
      request(a).patch("/s1").send({}),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});
