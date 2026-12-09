import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";

import type { IJwtPayload, Role } from "@/infra/utils/jwt";

// O JWT_SECRET é lido no carregamento do módulo: precisa existir antes do primeiro require do servidor.
process.env.JWT_SECRET = "segredo-de-teste";

const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { AppError } = require("@/infra/errors/AppError") as typeof import("@/infra/errors/AppError");
const { AgendamentoController } = require("@/infra/http/controllers/AgendamentoController") as typeof import("@/infra/http/controllers/AgendamentoController");
const { HorariosDisponiveisController } = require("@/infra/http/controllers/HorariosDisponiveisController") as typeof import("@/infra/http/controllers/HorariosDisponiveisController");
const { IndisponibilidadeController } = require("@/infra/http/controllers/IndisponibilidadeController") as typeof import("@/infra/http/controllers/IndisponibilidadeController");
const { IndisponibilidadeRecorrenteController } = require("@/infra/http/controllers/IndisponibilidadeRecorrenteController") as typeof import("@/infra/http/controllers/IndisponibilidadeRecorrenteController");
const { routerAgendamento } = require("@/infra/http/routes/agendamento.routes") as typeof import("@/infra/http/routes/agendamento.routes");
const { routerHorariosDisponiveis } = require("@/infra/http/routes/horarios-disponiveis.routes") as typeof import("@/infra/http/routes/horarios-disponiveis.routes");
const { routerIndisponibilidade } = require("@/infra/http/routes/unavailability.routes") as typeof import("@/infra/http/routes/unavailability.routes");
const { routerIndisponibilidadeRecorrente } = require("@/infra/http/routes/recurring-unavailability.routes") as typeof import("@/infra/http/routes/recurring-unavailability.routes");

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

const comUsuario =
  (usuario: IJwtPayload) =>
  (req: express.Request, _res: express.Response, next: express.NextFunction): void => {
    req.usuario = usuario;
    next();
  };

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("rotas de agendamento", () => {
  const listarAgendaProfissionalUC = { executar: mockAsync() };
  const listarAgendamentosClienteUC = { executar: mockAsync() };
  const profissionalRepository = { listarPorUserId: mockAsync() };
  const criarUC = { executar: mockAsync() };
  const cancelarUC = { executar: mockAsync() };
  const concluirUC = { executar: mockAsync() };
  const reagendarUC = { executar: mockAsync() };
  const responderSolicitacaoUC = { executar: mockAsync() };
  const listarAgendaBarbeariaUC = { executar: mockAsync() };
  const mudarAtendimentoUC = { executar: mockAsync() };
  const sugerirUC = { executar: mockAsync() };
  const responderSugestaoUC = { executar: mockAsync() };

  const controller = instanciar(AgendamentoController, [
    listarAgendaProfissionalUC,
    listarAgendamentosClienteUC,
    profissionalRepository,
    criarUC,
    cancelarUC,
    concluirUC,
    reagendarUC,
    responderSolicitacaoUC,
    listarAgendaBarbeariaUC,
    mudarAtendimentoUC,
    sugerirUC,
    responderSugestaoUC,
  ]);

  const app = appDe((a) => a.use("/agendamentos", routerAgendamento(controller)));

  it("lista os agendamentos do cliente", async () => {
    listarAgendamentosClienteUC.executar.mockResolvedValue([{ id: "a1" }]);
    const r = await request(app).get("/agendamentos").set("Authorization", bearer(["cliente"], "c1"));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ agendamentos: [{ id: "a1" }] });
    expect(listarAgendamentosClienteUC.executar).toHaveBeenCalledWith("c1");
  });

  it("lista a agenda do profissional a partir dos seus vínculos", async () => {
    profissionalRepository.listarPorUserId.mockResolvedValue([{ id: "p1", barbershopId: "b1" }]);
    listarAgendaProfissionalUC.executar.mockResolvedValue([{ id: "a1" }]);
    const r = await request(app).get("/agendamentos/minha-agenda").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ agendamentos: [{ id: "a1" }] });
    expect(listarAgendaProfissionalUC.executar).toHaveBeenCalledWith("p1");
  });

  it("filtra os vínculos pela barbearia informada", async () => {
    profissionalRepository.listarPorUserId.mockResolvedValue([{ id: "p1", barbershopId: "b1" }]);
    const r = await request(app)
      .get("/agendamentos/minha-agenda")
      .query({ barbershopId: "b2" })
      .set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ agendamentos: [] });
  });

  it("responde 404 quando o profissional não tem vínculo", async () => {
    profissionalRepository.listarPorUserId.mockResolvedValue([]);
    const r = await request(app).get("/agendamentos/minha-agenda").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(404);
    expect(r.body.error).toBe("PROFESSIONAL_NOT_FOUND");
  });

  it("nega a agenda do profissional para quem não é profissional", async () => {
    const a = appDe((x) => {
      x.use(comUsuario({ id: "u1", email: "a@b.com", role: "cliente", roles: ["cliente"] }));
      x.get("/agenda", (q, s, n) => controller.listarMinhaAgenda(q, s, n));
    });
    const r = await request(a).get("/agenda");

    expect(r.status).toBe(403);
    expect(r.body.error).toBe("FORBIDDEN");
  });

  it("lista a agenda da barbearia (owner)", async () => {
    listarAgendaBarbeariaUC.executar.mockResolvedValue([{ id: "a1" }]);
    const r = await request(app)
      .get("/agendamentos/barbearia/b1")
      .set("Authorization", bearer(["owner"], "o1"));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ agendamentos: [{ id: "a1" }] });
    expect(listarAgendaBarbeariaUC.executar).toHaveBeenCalledWith("b1", "o1");
  });

  it("aprova um pedido de horário", async () => {
    responderSolicitacaoUC.executar.mockResolvedValue(undefined);
    const r = await request(app).patch("/agendamentos/a1/aprovar").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(responderSolicitacaoUC.executar).toHaveBeenCalledWith("a1", "aprovar", "u1", undefined);
  });

  it("recusa um pedido de horário com motivo", async () => {
    responderSolicitacaoUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .patch("/agendamentos/a1/recusar")
      .set("Authorization", bearer(["profissional"], "u1"))
      .send({ motivo: "sem vaga" });

    expect(r.status).toBe(204);
    expect(responderSolicitacaoUC.executar).toHaveBeenCalledWith("a1", "recusar", "u1", "sem vaga");
  });

  it("inicia o atendimento", async () => {
    mudarAtendimentoUC.executar.mockResolvedValue(undefined);
    const r = await request(app).patch("/agendamentos/a1/iniciar").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(mudarAtendimentoUC.executar).toHaveBeenCalledWith("a1", "iniciar", "u1");
  });

  it("marca o cliente como não compareceu", async () => {
    mudarAtendimentoUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .patch("/agendamentos/a1/nao-compareceu")
      .set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(mudarAtendimentoUC.executar).toHaveBeenCalledWith("a1", "nao_compareceu", "u1");
  });

  it("sugere outro horário para o pedido", async () => {
    sugerirUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .patch("/agendamentos/a1/sugerir")
      .set("Authorization", bearer(["profissional"], "u1"))
      .send({ date: "2026-01-02", time: "10:00" });

    expect(r.status).toBe(204);
    expect(sugerirUC.executar).toHaveBeenCalledWith("a1", "2026-01-02", "10:00", "u1");
  });

  it("aceita a sugestão de horário", async () => {
    responderSugestaoUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .patch("/agendamentos/a1/aceitar-sugestao")
      .set("Authorization", bearer(["cliente"], "c1"));

    expect(r.status).toBe(204);
    expect(responderSugestaoUC.executar).toHaveBeenCalledWith("a1", "aceitar", "c1");
  });

  it("recusa a sugestão de horário", async () => {
    responderSugestaoUC.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .patch("/agendamentos/a1/recusar-sugestao")
      .set("Authorization", bearer(["cliente"], "c1"));

    expect(r.status).toBe(204);
    expect(responderSugestaoUC.executar).toHaveBeenCalledWith("a1", "recusar", "c1");
  });

  it("cria um agendamento e responde 201", async () => {
    criarUC.executar.mockResolvedValue({ id: "a9" });
    const r = await request(app)
      .post("/agendamentos")
      .set("Authorization", bearer(["cliente"], "c1"))
      .send({ professionalId: UUID, serviceId: UUID, date: "2026-01-02", time: "10:00" });

    expect(r.status).toBe(201);
    expect(criarUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: "c1", professionalId: UUID, serviceId: UUID }),
    );
  });

  it("recusa agendar para quem não é cliente", async () => {
    const r = await request(app)
      .post("/agendamentos")
      .set("Authorization", bearer(["profissional"], "p1"))
      .send({ professionalId: UUID, serviceId: UUID, date: "2026-01-02", time: "10:00" });

    expect(r.status).toBe(403);
  });

  it("cancela um agendamento e responde 204", async () => {
    cancelarUC.executar.mockResolvedValue(undefined);
    const r = await request(app).patch("/agendamentos/a1/cancelar").set("Authorization", bearer(["cliente"], "c1"));

    expect(r.status).toBe(204);
    expect(cancelarUC.executar).toHaveBeenCalledWith("a1", "c1");
  });

  it("conclui um agendamento e responde 204", async () => {
    concluirUC.executar.mockResolvedValue(undefined);
    const r = await request(app).patch("/agendamentos/a1/concluir").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(concluirUC.executar).toHaveBeenCalledWith("a1", "u1");
  });

  it("reagenda um agendamento e responde 200", async () => {
    reagendarUC.executar.mockResolvedValue({ id: "a1", date: "2026-02-02" });
    const r = await request(app)
      .patch("/agendamentos/a1/reschedule")
      .set("Authorization", bearer(["cliente"], "c1"))
      .send({ date: "2026-02-02", time: "11:00" });

    expect(r.status).toBe(200);
    expect(reagendarUC.executar).toHaveBeenCalledWith("a1", { date: "2026-02-02", time: "11:00" }, "c1");
  });

  it("responde 401 sem usuário autenticado em todas as rotas de agendamento", async () => {
    const rotas = appDe((x) => {
      x.get("/meus", (q, s, n) => controller.listarMeusAgendamentos(q, s, n));
      x.get("/agenda", (q, s, n) => controller.listarMinhaAgenda(q, s, n));
      x.get("/barbearia/:barbershopId", (q, s, n) => controller.listarAgendaBarbearia(q, s, n));
      x.patch("/:id/aprovar", controller.responder("aprovar"));
      x.patch("/:id/iniciar", controller.mudar("iniciar"));
      x.patch("/:id/sugerir", controller.sugerir);
      x.patch("/:id/aceitar", controller.responderSugestao("aceitar"));
      x.post("/criar", (q, s, n) => controller.criar(q, s, n));
      x.patch("/:id/cancelar", (q, s, n) => controller.cancelar(q, s, n));
      x.patch("/:id/concluir", (q, s, n) => controller.concluir(q, s, n));
      x.patch("/:id/reagendar", (q, s, n) => controller.reagendar(q, s, n));
    });

    const respostas = await Promise.all([
      request(rotas).get("/meus"),
      request(rotas).get("/agenda"),
      request(rotas).get("/barbearia/b1"),
      request(rotas).patch("/x/aprovar"),
      request(rotas).patch("/x/iniciar"),
      request(rotas).patch("/x/sugerir").send({}),
      request(rotas).patch("/x/aceitar"),
      request(rotas).post("/criar").send({}),
      request(rotas).patch("/x/cancelar"),
      request(rotas).patch("/x/concluir"),
      request(rotas).patch("/x/reagendar").send({}),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe("rota de horários disponíveis", () => {
  const listarUC = { executar: mockAsync() };
  const controller = instanciar(HorariosDisponiveisController, [listarUC]);
  const app = appDe((a) => a.use("/slots", routerHorariosDisponiveis(controller)));

  it("lista os horários livres do profissional para um serviço", async () => {
    listarUC.executar.mockResolvedValue(["09:00", "09:30"]);
    const r = await request(app)
      .get("/slots")
      .query({ date: "2026-01-02", serviceId: UUID })
      .set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ slots: ["09:00", "09:30"] });
  });

  it("recusa a consulta com data inválida", async () => {
    const r = await request(app)
      .get("/slots")
      .query({ date: "02/01/2026", serviceId: UUID })
      .set("Authorization", bearer());

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });
});

describe("rotas de indisponibilidade", () => {
  const registrarUC = { executar: mockAsync() };
  const removerUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync() };
  const controller = instanciar(IndisponibilidadeController, [registrarUC, removerUC, listarUC]);
  const app = appDe((a) => a.use("/unavail", routerIndisponibilidade(controller)));

  it("lista as indisponibilidades do profissional", async () => {
    listarUC.executar.mockResolvedValue([{ id: "i1" }]);
    const r = await request(app).get("/unavail").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "i1" }]);
  });

  it("registra uma indisponibilidade e responde 201", async () => {
    registrarUC.executar.mockResolvedValue({ id: "i1" });
    const r = await request(app)
      .post("/unavail")
      .set("Authorization", bearer(["profissional"], "u1"))
      .send({ startsAt: "2026-01-02T10:00:00.000Z", endsAt: "2026-01-02T11:00:00.000Z", reason: "Almoço" });

    expect(r.status).toBe(201);
    expect(registrarUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ requesterId: "u1", startsAt: "2026-01-02T10:00:00.000Z" }),
    );
  });

  it("recusa uma indisponibilidade com fim antes do início", async () => {
    const r = await request(app)
      .post("/unavail")
      .set("Authorization", bearer())
      .send({ startsAt: "2026-01-02T11:00:00.000Z", endsAt: "2026-01-02T10:00:00.000Z" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });

  it("remove uma indisponibilidade e responde 204", async () => {
    removerUC.executar.mockResolvedValue(undefined);
    const r = await request(app).delete("/unavail/i1").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(removerUC.executar).toHaveBeenCalledWith(expect.objectContaining({ unavailabilityId: "i1", requesterId: "u1" }));
  });

  it("encaminha o erro da listagem para o errorHandler", async () => {
    listarUC.executar.mockRejectedValueOnce(new Error("falha inesperada"));
    const r = await request(app).get("/unavail").set("Authorization", bearer());

    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("responde 401 sem usuário em registrar/remover indisponibilidade", async () => {
    const a = appDe((x) => {
      x.post("/r", (q, s, n) => controller.registrar(q, s, n));
      x.delete("/r/i1", (q, s, n) => controller.remover(q, s, n));
    });

    const respostas = await Promise.all([request(a).post("/r").send({}), request(a).delete("/r/i1")]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe("rotas de indisponibilidade recorrente", () => {
  const registrarUC = { executar: mockAsync() };
  const removerUC = { executar: mockAsync() };
  const listarUC = { executar: mockAsync() };
  const controller = instanciar(IndisponibilidadeRecorrenteController, [registrarUC, removerUC, listarUC]);
  const app = appDe((a) => a.use("/recorrente", routerIndisponibilidadeRecorrente(controller)));

  it("lista as indisponibilidades recorrentes do profissional", async () => {
    listarUC.executar.mockResolvedValue([{ id: "r1" }]);
    const r = await request(app).get("/recorrente").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "r1" }]);
  });

  it("registra uma indisponibilidade recorrente e responde 201", async () => {
    registrarUC.executar.mockResolvedValue({ id: "r1" });
    const r = await request(app)
      .post("/recorrente")
      .set("Authorization", bearer(["profissional"], "u1"))
      .send({ dayOfWeek: 1, startTime: "09:00", endTime: "12:00" });

    expect(r.status).toBe(201);
    expect(registrarUC.executar).toHaveBeenCalledWith(expect.objectContaining({ requesterId: "u1", dayOfWeek: 1 }));
  });

  it("recusa uma recorrência com fim antes do início", async () => {
    const r = await request(app)
      .post("/recorrente")
      .set("Authorization", bearer())
      .send({ dayOfWeek: 1, startTime: "12:00", endTime: "09:00" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });

  it("remove uma indisponibilidade recorrente e responde 204", async () => {
    removerUC.executar.mockResolvedValue(undefined);
    const r = await request(app).delete("/recorrente/r1").set("Authorization", bearer(["profissional"], "u1"));

    expect(r.status).toBe(204);
    expect(removerUC.executar).toHaveBeenCalledWith(
      expect.objectContaining({ recurringUnavailabilityId: "r1", requesterId: "u1" }),
    );
  });

  it("encaminha o erro da listagem recorrente para o errorHandler", async () => {
    listarUC.executar.mockRejectedValueOnce(new Error("falha inesperada"));
    const r = await request(app).get("/recorrente").set("Authorization", bearer());

    expect(r.status).toBe(500);
    expect(r.body.error).toBe("INTERNAL_ERROR");
  });

  it("responde 401 sem usuário em registrar/remover recorrência", async () => {
    const a = appDe((x) => {
      x.post("/r", (q, s, n) => controller.registrar(q, s, n));
      x.delete("/r/r1", (q, s, n) => controller.remover(q, s, n));
    });

    const respostas = await Promise.all([request(a).post("/r").send({}), request(a).delete("/r/r1")]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});
