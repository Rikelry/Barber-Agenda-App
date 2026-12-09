import { describe, expect, it, jest } from "@jest/globals";

import { DomainError } from "@/model/errors";
import type { IApiService } from "@/model/services/iApiService";
import {
  HttpAgendaDataSource,
  toAgendaAppointment,
} from "@/infra/datasources/httpAgendaDataSource";
import {
  HttpPortfolioDataSource,
  toPortfolioPhoto,
} from "@/infra/datasources/httpPortfolioDataSource";
import { HttpProfessionalDataSource } from "@/infra/datasources/httpProfessionalDataSource";

// A API de rede é substituída por funções controladas: os data sources só montam a rota/corpo e
// convertem o DTO na entidade.
const criarApi = () => ({
  get: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  post: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  patch: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  delete: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  upload: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
});

const comoApi = (api: ReturnType<typeof criarApi>) => api as unknown as IApiService;

const itemDto = (over: Record<string, unknown> = {}) => ({
  id: "ag-1",
  barbershopId: "b-1",
  status: "agendado",
  client: { id: "c-1", name: "Ana", phone: "1199" },
  professional: { id: "p-1", name: "Beto" },
  service: { id: "s-1", name: "Corte", duration: 30 },
  date: "2026-12-09",
  startTime: "14:30",
  endTime: "15:00",
  ...over,
});

describe("toAgendaAppointment", () => {
  it("converte o DTO somando data e hora em Date local", () => {
    const item = toAgendaAppointment(itemDto() as never);

    expect(item.startsAt.getFullYear()).toBe(2026);
    expect(item.startsAt.getMonth()).toBe(11);
    expect(item.startsAt.getDate()).toBe(9);
    expect(item.startsAt.getHours()).toBe(14);
    expect(item.startsAt.getMinutes()).toBe(30);
    expect(item.status).toBe("confirmed");
    expect(item.proposal).toBeNull();
    expect(item.rejectionReason).toBeNull();
  });

  it("converte a proposta quando existe e assume status padrão se desconhecido", () => {
    const item = toAgendaAppointment(
      itemDto({
        status: "status-novo",
        rejectionReason: "sem vaga",
        proposal: { date: "2026-12-10", startTime: "09:00", endTime: "09:30" },
      }) as never,
    );

    expect(item.status).toBe("confirmed");
    expect(item.rejectionReason).toBe("sem vaga");
    expect(item.proposal?.startsAt.getDate()).toBe(10);
    expect(item.proposal?.endsAt.getMinutes()).toBe(30);
  });

  it("usa valores padrão quando a data e a hora vêm vazias", () => {
    const item = toAgendaAppointment(
      itemDto({
        date: "",
        startTime: "",
        endTime: "",
        proposal: { date: "", startTime: "", endTime: "" },
      }) as never,
    );

    expect(item.startsAt).toEqual(new Date(0, 0, 1, 0, 0));
    expect(item.endsAt).toEqual(new Date(0, 0, 1, 0, 0));
    expect(item.proposal?.startsAt).toEqual(new Date(0, 0, 1, 0, 0));
  });
});

describe("HttpAgendaDataSource", () => {
  it("lista a agenda do profissional sem barbearia na rota", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ agendamentos: [itemDto()] });

    const resultado = await new HttpAgendaDataSource(comoApi(api)).list({ kind: "professional" });

    expect(api.get).toHaveBeenCalledWith("/agendamentos/minha-agenda");
    expect(resultado).toHaveLength(1);
  });

  it("lista a agenda do profissional filtrando pela barbearia", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ agendamentos: [] });

    await new HttpAgendaDataSource(comoApi(api)).list({ kind: "professional", barbershopId: "b 1" });

    expect(api.get).toHaveBeenCalledWith("/agendamentos/minha-agenda?barbershopId=b%201");
  });

  it("lista a agenda da barbearia do dono", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ agendamentos: [] });

    await new HttpAgendaDataSource(comoApi(api)).list({ kind: "barbershop", barbershopId: "b-9" });

    expect(api.get).toHaveBeenCalledWith("/agendamentos/barbearia/b-9");
  });

  it("recusa resposta fora do formato esperado", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ agendamentos: "nao-e-lista" });

    await expect(
      new HttpAgendaDataSource(comoApi(api)).list({ kind: "professional" }),
    ).rejects.toBeInstanceOf(DomainError);
  });

  it("chama as rotas de aprovar, iniciar, concluir, faltar e cancelar", async () => {
    const api = criarApi();
    const agenda = new HttpAgendaDataSource(comoApi(api));

    await agenda.approve("a/1");
    await agenda.start("a/1");
    await agenda.complete("a/1");
    await agenda.noShow("a/1");
    await agenda.cancel("a/1");

    expect(api.patch).toHaveBeenNthCalledWith(1, "/agendamentos/a%2F1/aprovar");
    expect(api.patch).toHaveBeenNthCalledWith(2, "/agendamentos/a%2F1/iniciar");
    expect(api.patch).toHaveBeenNthCalledWith(3, "/agendamentos/a%2F1/concluir");
    expect(api.patch).toHaveBeenNthCalledWith(4, "/agendamentos/a%2F1/nao-compareceu");
    expect(api.patch).toHaveBeenNthCalledWith(5, "/agendamentos/a%2F1/cancelar");
  });

  it("recusa com motivo e sem motivo", async () => {
    const api = criarApi();
    const agenda = new HttpAgendaDataSource(comoApi(api));

    await agenda.reject("a-1", "lotado");
    await agenda.reject("a-1");

    expect(api.patch).toHaveBeenNthCalledWith(1, "/agendamentos/a-1/recusar", { motivo: "lotado" });
    expect(api.patch).toHaveBeenNthCalledWith(2, "/agendamentos/a-1/recusar", {});
  });

  it("sugere e remarca horários", async () => {
    const api = criarApi();
    const agenda = new HttpAgendaDataSource(comoApi(api));

    await agenda.propose("a-1", "2026-12-10", "09:00");
    await agenda.reschedule("a-1", "2026-12-11", "10:00");

    expect(api.patch).toHaveBeenNthCalledWith(1, "/agendamentos/a-1/sugerir", { date: "2026-12-10", time: "09:00" });
    expect(api.patch).toHaveBeenNthCalledWith(2, "/agendamentos/a-1/reschedule", { date: "2026-12-11", time: "10:00" });
  });

  it("lista só a hora dos horários livres", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ slots: ["09:00:00", "09:30:00"] });

    const slots = await new HttpAgendaDataSource(comoApi(api)).listAvailableSlots("b-1", "p-1", "s-1", "2026-12-09");

    expect(api.get).toHaveBeenCalledWith(
      "/barbershops/b-1/professionals/p-1/available-slots?date=2026-12-09&serviceId=s-1",
    );
    expect(slots).toEqual(["09:00", "09:30"]);
  });
});

describe("toPortfolioPhoto", () => {
  it("preenche os campos opcionais ausentes com valores neutros", () => {
    const foto = toPortfolioPhoto({
      id: "f-1",
      professionalId: "p-1",
      imageUrl: "https://img.png",
      caption: null,
      serviceId: null,
      featured: false,
      createdAt: "2026-01-02T03:04:05.000Z",
    });

    expect(foto.professionalName).toBe("");
    expect(foto.barbershopId).toBe("");
    expect(foto.serviceName).toBeNull();
    expect(foto.featured).toBe(false);
    expect(foto.createdAt).toBeInstanceOf(Date);
  });
});

describe("HttpPortfolioDataSource", () => {
  it("lista as rotas do portfólio", async () => {
    const api = criarApi();
    api.get.mockResolvedValue([]);
    const portfolio = new HttpPortfolioDataSource(comoApi(api));

    await portfolio.listMine();
    await portfolio.listByProfessional("p 1");
    await portfolio.listByBarbershop("b-1");
    await portfolio.listFeatured();

    expect(api.get).toHaveBeenNthCalledWith(1, "/portfolio/me");
    expect(api.get).toHaveBeenNthCalledWith(2, "/portfolio/professionals/p%201");
    expect(api.get).toHaveBeenNthCalledWith(3, "/portfolio/barbershops/b-1");
    expect(api.get).toHaveBeenNthCalledWith(4, "/portfolio/featured");
  });

  it("recusa listagem que não é array", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ dados: [] });

    await expect(new HttpPortfolioDataSource(comoApi(api)).listMine()).rejects.toBeInstanceOf(DomainError);
  });

  it("publica a foto convertendo a resposta", async () => {
    const api = criarApi();
    api.post.mockResolvedValueOnce({
      id: "f-1",
      professionalId: "p-1",
      imageUrl: "https://img.png",
      caption: "top",
      serviceId: "s-1",
      featured: true,
      createdAt: "2026-01-02T03:04:05.000Z",
    });

    const foto = await new HttpPortfolioDataSource(comoApi(api)).publish({
      imageUrl: "https://img.png",
      caption: "top",
      serviceId: "s-1",
      featured: true,
      clientConsent: true,
    });

    expect(api.post).toHaveBeenCalledWith("/portfolio/me", expect.any(Object));
    expect(foto.featured).toBe(true);
  });

  it("remove e denuncia a foto", async () => {
    const api = criarApi();
    const portfolio = new HttpPortfolioDataSource(comoApi(api));

    await portfolio.remove("f/1");
    await portfolio.report("f/1", null);
    await portfolio.report("f/1", "imprópria");

    expect(api.delete).toHaveBeenCalledWith("/portfolio/f%2F1");
    expect(api.post).toHaveBeenNthCalledWith(1, "/portfolio/f%2F1/denuncia", { motivo: null });
    expect(api.post).toHaveBeenNthCalledWith(2, "/portfolio/f%2F1/denuncia", { motivo: "imprópria" });
  });
});

describe("HttpProfessionalDataSource", () => {
  it("lista os vínculos assumindo especialidade nula quando ausente", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ vinculos: [{ id: "p-1", barbershopId: "b-1" }] });

    const vinculos = await new HttpProfessionalDataSource(comoApi(api)).listMyWorkplaces();

    expect(vinculos).toEqual([{ professionalId: "p-1", barbershopId: "b-1", specialty: null }]);
  });

  it("busca o profissional logado com e sem barbearia", async () => {
    const api = criarApi();
    api.get.mockResolvedValue({ id: "p-1", barbershopId: "b-1", specialty: "degrade" });
    const professional = new HttpProfessionalDataSource(comoApi(api));

    await expect(professional.getMe()).resolves.toEqual({
      professionalId: "p-1",
      barbershopId: "b-1",
      specialty: "degrade",
    });
    await professional.getMe("b 1");

    expect(api.get).toHaveBeenNthCalledWith(1, "/professionals/me");
    expect(api.get).toHaveBeenNthCalledWith(2, "/professionals/me?barbershopId=b%201");
  });

  it("falha quando a conta não está vinculada a uma barbearia", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ id: "p-1" });

    await expect(new HttpProfessionalDataSource(comoApi(api)).getMe()).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lista a agenda do profissional com status padrão se desconhecido", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({
      agendamentos: [{ id: "a-1", serviceId: "s-1", date: "2026-12-09", startTime: "08:00", endTime: "08:30", status: "novo" }],
    });

    const agenda = await new HttpProfessionalDataSource(comoApi(api)).listMyAgenda();

    expect(agenda[0]?.status).toBe("confirmed");
    expect(agenda[0]?.startsAt.getHours()).toBe(8);
  });

  it("usa valores padrão na agenda quando data e hora vêm vazias", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({
      agendamentos: [{ id: "a-1", serviceId: "s-1", date: "", startTime: "", endTime: "", status: "agendado" }],
    });

    const agenda = await new HttpProfessionalDataSource(comoApi(api)).listMyAgenda();

    expect(agenda[0]?.startsAt).toEqual(new Date(0, 0, 1, 0, 0));
    expect(agenda[0]?.endsAt).toEqual(new Date(0, 0, 1, 0, 0));
  });

  it("assume especialidade nula quando o profissional logado não tem", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ id: "p-1", barbershopId: "b-1" });

    const eu = await new HttpProfessionalDataSource(comoApi(api)).getMe();

    expect(eu).toEqual({ professionalId: "p-1", barbershopId: "b-1", specialty: null });
  });

  it("conclui e cancela um agendamento", async () => {
    const api = criarApi();
    const professional = new HttpProfessionalDataSource(comoApi(api));

    await professional.completeAppointment("a/1");
    await professional.cancelAppointment("a/1");

    expect(api.patch).toHaveBeenNthCalledWith(1, "/agendamentos/a%2F1/concluir");
    expect(api.patch).toHaveBeenNthCalledWith(2, "/agendamentos/a%2F1/cancelar");
  });

  it("lista, adiciona e remove bloqueios pontuais", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce([
      { id: "u-1", startsAt: "2026-12-09T10:00:00.000Z", endsAt: "2026-12-09T11:00:00.000Z", reason: null },
    ]);
    const professional = new HttpProfessionalDataSource(comoApi(api));
    const quem = { professionalId: "p-1", barbershopId: "b-1" };

    const bloqueios = await professional.listUnavailabilities(quem);
    await professional.addUnavailability(quem, new Date("2026-12-09T10:00:00.000Z"), new Date("2026-12-09T11:00:00.000Z"), "médico");
    await professional.addUnavailability(quem, new Date("2026-12-10T10:00:00.000Z"), new Date("2026-12-10T11:00:00.000Z"));
    await professional.removeUnavailability(quem, "u/1");

    expect(bloqueios[0]?.startsAt).toBeInstanceOf(Date);
    expect(api.get).toHaveBeenCalledWith("/barbershops/b-1/professionals/p-1/unavailability");
    expect(api.post).toHaveBeenNthCalledWith(1, "/barbershops/b-1/professionals/p-1/unavailability", {
      startsAt: "2026-12-09T10:00:00.000Z",
      endsAt: "2026-12-09T11:00:00.000Z",
      reason: "médico",
    });
    expect(api.post).toHaveBeenNthCalledWith(2, "/barbershops/b-1/professionals/p-1/unavailability", {
      startsAt: "2026-12-10T10:00:00.000Z",
      endsAt: "2026-12-10T11:00:00.000Z",
    });
    expect(api.delete).toHaveBeenCalledWith("/barbershops/b-1/professionals/p-1/unavailability/u%2F1");
  });

  it("lista, adiciona e remove bloqueios recorrentes", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce([
      { id: "r-1", dayOfWeek: 1, startTime: "12:00:00", endTime: "13:00:00", reason: "almoço" },
    ]);
    const professional = new HttpProfessionalDataSource(comoApi(api));
    const quem = { professionalId: "p-1", barbershopId: "b-1" };

    const recorrentes = await professional.listRecurringUnavailabilities(quem);
    await professional.addRecurringUnavailability(quem, 1, "12:00", "13:00", "almoço");
    await professional.addRecurringUnavailability(quem, 2, "12:00", "13:00");
    await professional.removeRecurringUnavailability(quem, "r/1");

    expect(recorrentes[0]).toMatchObject({ dayOfWeek: 1, startTime: "12:00", endTime: "13:00" });
    expect(api.get).toHaveBeenCalledWith("/barbershops/b-1/professionals/p-1/recurring-unavailability");
    expect(api.post).toHaveBeenNthCalledWith(1, "/barbershops/b-1/professionals/p-1/recurring-unavailability", {
      dayOfWeek: 1,
      startTime: "12:00",
      endTime: "13:00",
      reason: "almoço",
    });
    expect(api.post).toHaveBeenNthCalledWith(2, "/barbershops/b-1/professionals/p-1/recurring-unavailability", {
      dayOfWeek: 2,
      startTime: "12:00",
      endTime: "13:00",
    });
    expect(api.delete).toHaveBeenCalledWith("/barbershops/b-1/professionals/p-1/recurring-unavailability/r%2F1");
  });
});
