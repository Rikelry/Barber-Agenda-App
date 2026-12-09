import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import type { Agendamento } from "@/model/entities/Agendamento";
import type { Barbearia } from "@/model/entities/Barbearia";
import type { BusinessHours } from "@/model/entities/HorarioFuncionamento";
import type { Indisponibilidade } from "@/model/entities/Indisponibilidade";
import type { IndisponibilidadeRecorrente } from "@/model/entities/IndisponibilidadeRecorrente";
import type { Profissional } from "@/model/entities/Profissional";
import type { Servico } from "@/model/entities/Servico";
import type { IAgendamentoRepository } from "@/model/datasources/IAgendamentoRepository";
import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IBusinessHoursRepository } from "@/model/datasources/IBusinessHoursRepository";
import type { IIndisponibilidadeRepository } from "@/model/datasources/IIndisponibilidadeRepository";
import type { IIndisponibilidadeRecorrenteRepository } from "@/model/datasources/IIndisponibilidadeRecorrenteRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IServicoRepository } from "@/model/datasources/IServicoRepository";
import { CriarHorarioFuncionamentoUseCase } from "@/usecase/CriarHorarioFuncionamentoUseCase";
import { ListarHorariosDisponiveisUseCase } from "@/usecase/ListarHorariosDisponiveisUseCase";
import { ListarHorariosFuncionamentoUseCase } from "@/usecase/ListarHorariosFuncionamentoUseCase";
import { ListarIndisponibilidadesUseCase } from "@/usecase/ListarIndisponibilidadesUseCase";
import { ListarIndisponibilidadesRecorrentesUseCase } from "@/usecase/ListarIndisponibilidadesRecorrentesUseCase";
import { RegistrarIndisponibilidadeUseCase } from "@/usecase/RegistrarIndisponibilidadeUseCase";
import { RegistrarIndisponibilidadeRecorrenteUseCase } from "@/usecase/RegistrarIndisponibilidadeRecorrenteUseCase";
import { RemoverIndisponibilidadeUseCase } from "@/usecase/RemoverIndisponibilidadeUseCase";
import { RemoverIndisponibilidadeRecorrenteUseCase } from "@/usecase/RemoverIndisponibilidadeRecorrenteUseCase";
import { VerificarBloqueioUseCase } from "@/usecase/VerificarBloqueioUseCase";

// --- Fábricas de entidades (cenários base reutilizados pelos testes) ---

const horarioFuncionamento = (id: string, dayOfWeek: number, openTime: string, closeTime: string): BusinessHours => ({
  id,
  barbershopId: "b1",
  dayOfWeek,
  openTime,
  closeTime,
});

const profissional = (over: Partial<Profissional> = {}): Profissional => ({
  id: "p1",
  userId: "u-prof",
  barbershopId: "b1",
  specialty: null,
  createdAt: "2026-01-01",
  ...over,
});

const barbearia = (ownerId: string): Barbearia => ({
  id: "b1",
  name: "Barbearia do Zé",
  address: "Rua 1",
  phone: "0000",
  ownerId,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
});

const servico = (durationMinutes: number): Servico => ({
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes,
  price: 40,
  createdAt: "2026-01-01",
});

const agendamentoDoDia = (startTime: string, endTime: string): Agendamento => ({
  id: "a1",
  clientId: "c1",
  professionalId: "p1",
  serviceId: "s1",
  barbershopId: "b1",
  date: "2026-12-15",
  startTime,
  endTime,
  status: "agendado",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
});

const indisponibilidade = (startsAt: string, endsAt: string): Indisponibilidade => ({
  id: "i1",
  professionalId: "p1",
  startsAt,
  endsAt,
  reason: null,
  createdAt: "2026-01-01",
});

const indisponibilidadeRecorrente = (dayOfWeek: number, startTime: string, endTime: string): IndisponibilidadeRecorrente => ({
  id: "ir1",
  professionalId: "p1",
  dayOfWeek,
  startTime,
  endTime,
  reason: null,
  createdAt: "2026-01-01",
});

describe("ListarHorariosFuncionamentoUseCase", () => {
  it("devolve os horários de funcionamento cadastrados na barbearia", async () => {
    const horarios = [horarioFuncionamento("h1", 2, "09:00", "18:00")];
    const businessHours = {
      listarPorBarbeariaId: jest.fn<(barbershopId: string) => Promise<BusinessHours[]>>(async () => horarios),
    } as unknown as jest.Mocked<IBusinessHoursRepository>;

    await expect(new ListarHorariosFuncionamentoUseCase(businessHours).executar("b1")).resolves.toEqual(horarios);
    expect(businessHours.listarPorBarbeariaId).toHaveBeenCalledWith("b1");
  });
});

describe("CriarHorarioFuncionamentoUseCase", () => {
  const dto = { barbershopId: "b1", dayOfWeek: 2, openTime: "09:00", closeTime: "18:00", ownerId: "dono" };

  const montar = (o: { barbearia: Barbearia | null; existentes: BusinessHours[] }) => {
    const businessHours = {
      listarPorBarbeariaId: jest.fn<(barbershopId: string) => Promise<BusinessHours[]>>(async () => o.existentes),
      atualizar: jest.fn<(id: string, data: Partial<BusinessHours>) => Promise<BusinessHours>>(async (id, data) => ({
        ...horarioFuncionamento(id, dto.dayOfWeek, "09:00", "18:00"),
        ...data,
      })),
      salvar: jest.fn<(data: Omit<BusinessHours, "id">) => Promise<BusinessHours>>(async (data) => ({ ...data, id: "h-novo" })),
    } as unknown as jest.Mocked<IBusinessHoursRepository>;
    const barbearias = {
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => o.barbearia),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    return {
      casos: new CriarHorarioFuncionamentoUseCase(businessHours, barbearias),
      businessHours,
    };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { casos } = montar({ barbearia: null, existentes: [] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("recusa quem não é o dono da barbearia", async () => {
    const { casos } = montar({ barbearia: barbearia("outro"), existentes: [] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("atualiza o horário quando o dia já está cadastrado", async () => {
    const { casos, businessHours } = montar({ barbearia: barbearia("dono"), existentes: [horarioFuncionamento("h1", 2, "08:00", "12:00")] });
    await casos.executar({ ...dto, openTime: "10:00", closeTime: "20:00" });
    expect(businessHours.atualizar).toHaveBeenCalledWith("h1", { openTime: "10:00", closeTime: "20:00" });
    expect(businessHours.salvar).not.toHaveBeenCalled();
  });

  it("cadastra o horário quando o dia ainda não existe", async () => {
    const { casos, businessHours } = montar({ barbearia: barbearia("dono"), existentes: [] });
    await casos.executar(dto);
    expect(businessHours.salvar).toHaveBeenCalledWith({
      barbershopId: "b1",
      dayOfWeek: 2,
      openTime: "09:00",
      closeTime: "18:00",
    });
    expect(businessHours.atualizar).not.toHaveBeenCalled();
  });
});

describe("ListarHorariosDisponiveisUseCase", () => {
  const HOJE = "2026-12-08"; // terça-feira, com o relógio fixado abaixo às 09:00 da agenda
  const FUTURO = "2026-12-15"; // terça-feira seguinte
  const DIA_TERCA = 2;

  const montar = (o: {
    profissional: Profissional | null;
    servico: Servico | null;
    horarios: BusinessHours[];
    agendamentos?: Agendamento[];
    indisponibilidades?: Indisponibilidade[];
    recorrentes?: IndisponibilidadeRecorrente[];
  }) => {
    const profissionais = {
      buscarPorIdGlobal: jest.fn<(id: string) => Promise<Profissional | null>>(async () => o.profissional),
    } as unknown as jest.Mocked<IProfissionalRepository>;
    const servicos = {
      buscarPorId: jest.fn<(id: string, barbershopId: string) => Promise<Servico | null>>(async () => o.servico),
    } as unknown as jest.Mocked<IServicoRepository>;
    const businessHours = {
      listarPorBarbeariaId: jest.fn<(barbershopId: string) => Promise<BusinessHours[]>>(async () => o.horarios),
    } as unknown as jest.Mocked<IBusinessHoursRepository>;
    const agendamentos = {
      listarPorProfissionalEData: jest.fn<(professionalId: string, date: string) => Promise<Agendamento[]>>(async () => o.agendamentos ?? []),
    } as unknown as jest.Mocked<IAgendamentoRepository>;
    const indisponibilidades = {
      listarPorProfissional: jest.fn<(professionalId: string) => Promise<Indisponibilidade[]>>(async () => o.indisponibilidades ?? []),
    } as unknown as jest.Mocked<IIndisponibilidadeRepository>;
    const recorrentes = {
      listarPorProfissional: jest.fn<(professionalId: string) => Promise<IndisponibilidadeRecorrente[]>>(async () => o.recorrentes ?? []),
    } as unknown as jest.Mocked<IIndisponibilidadeRecorrenteRepository>;
    const barbearias = {
      // Barbearia aprovada: a moderação (issue #30) libera a listagem de horários.
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => barbearia("dono")),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    return new ListarHorariosDisponiveisUseCase(profissionais, servicos, businessHours, agendamentos, indisponibilidades, recorrentes, barbearias);
  };

  beforeEach(() => {
    jest.useFakeTimers();
    // 12:00 UTC = 09:00 no fuso da agenda (-03:00): "agora" = 2026-12-08, 540 minutos.
    jest.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("recusa uma data no passado antes de consultar qualquer repositório", async () => {
    const casos = montar({ profissional: profissional(), servico: servico(60), horarios: [] });
    await expect(casos.executar("b1", "p1", "2026-12-07", "s1")).rejects.toMatchObject({ statusCode: 400, code: "INVALID_DATE" });
  });

  it("recusa profissional inexistente, removido ou de outra barbearia", async () => {
    const inexistente = montar({ profissional: null, servico: servico(60), horarios: [] });
    await expect(inexistente.executar("b1", "p1", FUTURO, "s1")).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });

    const removido = montar({ profissional: profissional({ deletedAt: "2026-01-02" }), servico: servico(60), horarios: [] });
    await expect(removido.executar("b1", "p1", FUTURO, "s1")).rejects.toMatchObject({ statusCode: 404 });

    const outraBarbearia = montar({ profissional: profissional({ barbershopId: "b2" }), servico: servico(60), horarios: [] });
    await expect(outraBarbearia.executar("b1", "p1", FUTURO, "s1")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("recusa quando o serviço não existe na barbearia", async () => {
    const casos = montar({ profissional: profissional(), servico: null, horarios: [] });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).rejects.toMatchObject({ statusCode: 404, code: "SERVICE_NOT_FOUND" });
  });

  it("devolve lista vazia quando a barbearia não abre no dia da semana", async () => {
    const casos = montar({ profissional: profissional(), servico: servico(60), horarios: [horarioFuncionamento("h1", 3, "09:00", "12:00")] });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).resolves.toEqual([]);
  });

  it("gera horários na duração do serviço dentro do horário de funcionamento", async () => {
    const casos = montar({ profissional: profissional(), servico: servico(60), horarios: [horarioFuncionamento("h1", DIA_TERCA, "09:00", "11:00")] });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).resolves.toEqual(["09:00", "10:00"]);
  });

  it("descarta os horários que já passaram quando o dia é hoje", async () => {
    const casos = montar({ profissional: profissional(), servico: servico(60), horarios: [horarioFuncionamento("h1", DIA_TERCA, "08:00", "11:00")] });
    await expect(casos.executar("b1", "p1", HOJE, "s1")).resolves.toEqual(["10:00"]);
  });

  it("descarta horários que colidem com um agendamento do dia", async () => {
    const casos = montar({
      profissional: profissional(),
      servico: servico(60),
      horarios: [horarioFuncionamento("h1", DIA_TERCA, "09:00", "12:00")],
      agendamentos: [agendamentoDoDia("09:00", "10:00")],
    });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).resolves.toEqual(["10:00", "11:00"]);
  });

  it("descarta horários que colidem com uma indisponibilidade do profissional", async () => {
    const casos = montar({
      profissional: profissional(),
      servico: servico(60),
      horarios: [horarioFuncionamento("h1", DIA_TERCA, "09:00", "12:00")],
      indisponibilidades: [indisponibilidade("2026-12-15T09:30:00-03:00", "2026-12-15T10:30:00-03:00")],
    });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).resolves.toEqual(["11:00"]);
  });

  it("descarta horários que colidem com uma indisponibilidade recorrente do dia da semana", async () => {
    const casos = montar({
      profissional: profissional(),
      servico: servico(60),
      horarios: [horarioFuncionamento("h1", DIA_TERCA, "09:00", "12:00")],
      recorrentes: [indisponibilidadeRecorrente(DIA_TERCA, "09:00:00", "10:00:00")],
    });
    await expect(casos.executar("b1", "p1", FUTURO, "s1")).resolves.toEqual(["10:00", "11:00"]);
  });
});

describe("VerificarBloqueioUseCase", () => {
  const montar = (especifico: boolean, recorrente: boolean) => {
    const indisponibilidades = {
      existeConflito: jest.fn<(professionalId: string, startsAt: string, endsAt: string) => Promise<boolean>>(async () => especifico),
    } as unknown as jest.Mocked<IIndisponibilidadeRepository>;
    const recorrentes = {
      existeConflito: jest.fn<(professionalId: string, dayOfWeek: number, startTime: string, endTime: string) => Promise<boolean>>(async () => recorrente),
    } as unknown as jest.Mocked<IIndisponibilidadeRecorrenteRepository>;
    return { casos: new VerificarBloqueioUseCase(indisponibilidades, recorrentes), recorrentes };
  };

  it("bloqueia quando há indisponibilidade por data no período", async () => {
    const { casos, recorrentes } = montar(true, false);
    await expect(casos.executar("p1", "2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00")).resolves.toBe(true);
    expect(recorrentes.existeConflito).not.toHaveBeenCalled();
  });

  it("bloqueia pela recorrente quando não há bloqueio por data, no dia e faixa corretos", async () => {
    const { casos, recorrentes } = montar(false, true);
    await expect(casos.executar("p1", "2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00")).resolves.toBe(true);
    expect(recorrentes.existeConflito).toHaveBeenCalledWith("p1", 2, "10:00", "11:00");
  });

  it("libera quando não há nenhum conflito", async () => {
    const { casos } = montar(false, false);
    await expect(casos.executar("p1", "2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00")).resolves.toBe(false);
  });
});

describe("ListarIndisponibilidadesUseCase", () => {
  it("devolve as indisponibilidades registradas do profissional", async () => {
    const registradas = [indisponibilidade("2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00")];
    const indisponibilidades = {
      listarPorProfissional: jest.fn<(professionalId: string) => Promise<Indisponibilidade[]>>(async () => registradas),
    } as unknown as jest.Mocked<IIndisponibilidadeRepository>;

    await expect(new ListarIndisponibilidadesUseCase(indisponibilidades).executar("p1")).resolves.toEqual(registradas);
    expect(indisponibilidades.listarPorProfissional).toHaveBeenCalledWith("p1");
  });
});

describe("ListarIndisponibilidadesRecorrentesUseCase", () => {
  it("devolve as indisponibilidades recorrentes do profissional", async () => {
    const registradas = [indisponibilidadeRecorrente(0, "09:00", "12:00")];
    const recorrentes = {
      listarPorProfissional: jest.fn<(professionalId: string) => Promise<IndisponibilidadeRecorrente[]>>(async () => registradas),
    } as unknown as jest.Mocked<IIndisponibilidadeRecorrenteRepository>;

    await expect(new ListarIndisponibilidadesRecorrentesUseCase(recorrentes).executar("p1")).resolves.toEqual(registradas);
    expect(recorrentes.listarPorProfissional).toHaveBeenCalledWith("p1");
  });
});

describe("RegistrarIndisponibilidadeUseCase", () => {
  const dto = {
    barbershopId: "b1",
    professionalId: "p1",
    requesterId: "u-prof",
    startsAt: "2026-12-15T10:00:00-03:00",
    endsAt: "2026-12-15T11:00:00-03:00",
  };

  const montar = (o: { profissional: Profissional | null; barbearia?: Barbearia | null; horarios: BusinessHours[] }) => {
    const criar = jest.fn<(data: Omit<Indisponibilidade, "id" | "createdAt">) => Promise<Indisponibilidade>>(async (data) => ({
      ...data,
      id: "i-nova",
      createdAt: "2026-01-01",
    }));
    const indisponibilidades = { criar } as unknown as jest.Mocked<IIndisponibilidadeRepository>;
    const profissionais = {
      buscarCompletoPorId: jest.fn<(id: string, barbershopId: string) => Promise<Profissional | null>>(async () => o.profissional),
    } as unknown as jest.Mocked<IProfissionalRepository>;
    const barbearias = {
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => o.barbearia ?? null),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    const businessHours = {
      listarPorBarbeariaId: jest.fn<(barbershopId: string) => Promise<BusinessHours[]>>(async () => o.horarios),
    } as unknown as jest.Mocked<IBusinessHoursRepository>;
    return { casos: new RegistrarIndisponibilidadeUseCase(indisponibilidades, profissionais, barbearias, businessHours), indisponibilidades };
  };

  it("recusa quando o profissional não existe", async () => {
    const { casos } = montar({ profissional: null, horarios: [] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quem não é o profissional nem o dono da barbearia", async () => {
    const { casos } = montar({ profissional: profissional(), barbearia: barbearia("outro"), horarios: [] });
    await expect(casos.executar({ ...dto, requesterId: "intruso" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("o próprio profissional registra a indisponibilidade", async () => {
    const { casos, indisponibilidades } = montar({ profissional: profissional(), horarios: [] });
    await casos.executar(dto);
    expect(indisponibilidades.criar).toHaveBeenCalledWith({
      professionalId: "p1",
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      reason: null,
    });
  });

  it("o dono da barbearia registra em nome do profissional", async () => {
    const { casos, indisponibilidades } = montar({ profissional: profissional(), barbearia: barbearia("dono"), horarios: [] });
    await casos.executar({ ...dto, requesterId: "dono", reason: "almoço" });
    expect(indisponibilidades.criar).toHaveBeenCalledWith(expect.objectContaining({ reason: "almoço" }));
  });

  it("recusa quando a barbearia não abre naquele dia", async () => {
    const { casos } = montar({ profissional: profissional(), horarios: [horarioFuncionamento("h1", 3, "09:00", "18:00")] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 400, code: "BARBERSHOP_CLOSED_ON_DAY" });
  });

  it("registra quando a barbearia abre naquele dia", async () => {
    const { casos, indisponibilidades } = montar({ profissional: profissional(), horarios: [horarioFuncionamento("h1", 2, "09:00", "18:00")] });
    await casos.executar(dto);
    expect(indisponibilidades.criar).toHaveBeenCalledWith(expect.objectContaining({ professionalId: "p1" }));
  });
});

describe("RegistrarIndisponibilidadeRecorrenteUseCase", () => {
  const dto = {
    barbershopId: "b1",
    professionalId: "p1",
    requesterId: "u-prof",
    dayOfWeek: 2,
    startTime: "10:00",
    endTime: "11:00",
  };

  const montar = (o: { profissional: Profissional | null; barbearia?: Barbearia | null; horarios: BusinessHours[] }) => {
    const criar = jest.fn<(data: Omit<IndisponibilidadeRecorrente, "id" | "createdAt">) => Promise<IndisponibilidadeRecorrente>>(
      async (data) => ({ ...data, id: "ir-nova", createdAt: "2026-01-01" }),
    );
    const recorrentes = { criar } as unknown as jest.Mocked<IIndisponibilidadeRecorrenteRepository>;
    const profissionais = {
      buscarCompletoPorId: jest.fn<(id: string, barbershopId: string) => Promise<Profissional | null>>(async () => o.profissional),
    } as unknown as jest.Mocked<IProfissionalRepository>;
    const barbearias = {
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => o.barbearia ?? null),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    const businessHours = {
      listarPorBarbeariaId: jest.fn<(barbershopId: string) => Promise<BusinessHours[]>>(async () => o.horarios),
    } as unknown as jest.Mocked<IBusinessHoursRepository>;
    return {
      casos: new RegistrarIndisponibilidadeRecorrenteUseCase(recorrentes, profissionais, barbearias, businessHours),
      recorrentes,
    };
  };

  it("recusa quando o profissional não existe", async () => {
    const { casos } = montar({ profissional: null, horarios: [] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quem não é o profissional nem o dono da barbearia", async () => {
    const { casos } = montar({ profissional: profissional(), barbearia: barbearia("outro"), horarios: [] });
    await expect(casos.executar({ ...dto, requesterId: "intruso" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("o próprio profissional registra o bloqueio recorrente", async () => {
    const { casos, recorrentes } = montar({ profissional: profissional(), horarios: [] });
    await casos.executar(dto);
    expect(recorrentes.criar).toHaveBeenCalledWith({
      professionalId: "p1",
      dayOfWeek: 2,
      startTime: "10:00",
      endTime: "11:00",
      reason: null,
    });
  });

  it("o dono da barbearia registra em nome do profissional", async () => {
    const { casos, recorrentes } = montar({ profissional: profissional(), barbearia: barbearia("dono"), horarios: [] });
    await casos.executar({ ...dto, requesterId: "dono", reason: "domingo" });
    expect(recorrentes.criar).toHaveBeenCalledWith(expect.objectContaining({ reason: "domingo" }));
  });

  it("recusa quando a barbearia não abre nesse dia da semana", async () => {
    const { casos } = montar({ profissional: profissional(), horarios: [horarioFuncionamento("h1", 3, "09:00", "18:00")] });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 400, code: "BARBERSHOP_CLOSED_ON_DAY" });
  });

  it("registra quando a barbearia abre nesse dia da semana", async () => {
    const { casos, recorrentes } = montar({ profissional: profissional(), horarios: [horarioFuncionamento("h1", 2, "09:00", "18:00")] });
    await casos.executar(dto);
    expect(recorrentes.criar).toHaveBeenCalledWith(expect.objectContaining({ dayOfWeek: 2 }));
  });
});

describe("RemoverIndisponibilidadeUseCase", () => {
  const dto = { barbershopId: "b1", professionalId: "p1", unavailabilityId: "i1", requesterId: "u-prof" };

  const montar = (o: { profissional: Profissional | null; indisponibilidade: Indisponibilidade | null; barbearia?: Barbearia | null }) => {
    const indisponibilidades = {
      buscarPorId: jest.fn<(id: string, professionalId: string) => Promise<Indisponibilidade | null>>(async () => o.indisponibilidade),
      remover: jest.fn<(id: string, professionalId: string) => Promise<void>>(async () => undefined),
    } as unknown as jest.Mocked<IIndisponibilidadeRepository>;
    const profissionais = {
      buscarCompletoPorId: jest.fn<(id: string, barbershopId: string) => Promise<Profissional | null>>(async () => o.profissional),
    } as unknown as jest.Mocked<IProfissionalRepository>;
    const barbearias = {
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => o.barbearia ?? null),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    return { casos: new RemoverIndisponibilidadeUseCase(indisponibilidades, profissionais, barbearias), indisponibilidades };
  };

  it("recusa quando o profissional não existe", async () => {
    const { casos } = montar({ profissional: null, indisponibilidade: null });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quando a indisponibilidade não existe", async () => {
    const { casos } = montar({ profissional: profissional(), indisponibilidade: null });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "UNAVAILABILITY_NOT_FOUND" });
  });

  it("recusa quem não é o profissional nem o dono da barbearia", async () => {
    const { casos } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidade("2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00"),
      barbearia: barbearia("outro"),
    });
    await expect(casos.executar({ ...dto, requesterId: "intruso" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("o próprio profissional remove a indisponibilidade", async () => {
    const { casos, indisponibilidades } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidade("2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00"),
    });
    await casos.executar(dto);
    expect(indisponibilidades.remover).toHaveBeenCalledWith("i1", "p1");
  });

  it("o dono da barbearia remove em nome do profissional", async () => {
    const { casos, indisponibilidades } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidade("2026-12-15T10:00:00-03:00", "2026-12-15T11:00:00-03:00"),
      barbearia: barbearia("dono"),
    });
    await casos.executar({ ...dto, requesterId: "dono" });
    expect(indisponibilidades.remover).toHaveBeenCalledWith("i1", "p1");
  });
});

describe("RemoverIndisponibilidadeRecorrenteUseCase", () => {
  const dto = { barbershopId: "b1", professionalId: "p1", recurringUnavailabilityId: "ir1", requesterId: "u-prof" };

  const montar = (o: {
    profissional: Profissional | null;
    indisponibilidade: IndisponibilidadeRecorrente | null;
    barbearia?: Barbearia | null;
  }) => {
    const recorrentes = {
      buscarPorId: jest.fn<(id: string, professionalId: string) => Promise<IndisponibilidadeRecorrente | null>>(async () => o.indisponibilidade),
      remover: jest.fn<(id: string, professionalId: string) => Promise<void>>(async () => undefined),
    } as unknown as jest.Mocked<IIndisponibilidadeRecorrenteRepository>;
    const profissionais = {
      buscarCompletoPorId: jest.fn<(id: string, barbershopId: string) => Promise<Profissional | null>>(async () => o.profissional),
    } as unknown as jest.Mocked<IProfissionalRepository>;
    const barbearias = {
      buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(async () => o.barbearia ?? null),
    } as unknown as jest.Mocked<IBarbeariaRepository>;
    return { casos: new RemoverIndisponibilidadeRecorrenteUseCase(recorrentes, profissionais, barbearias), recorrentes };
  };

  it("recusa quando o profissional não existe", async () => {
    const { casos } = montar({ profissional: null, indisponibilidade: null });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quando a indisponibilidade recorrente não existe", async () => {
    const { casos } = montar({ profissional: profissional(), indisponibilidade: null });
    await expect(casos.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "UNAVAILABILITY_NOT_FOUND" });
  });

  it("recusa quem não é o profissional nem o dono da barbearia", async () => {
    const { casos } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidadeRecorrente(2, "10:00", "11:00"),
      barbearia: barbearia("outro"),
    });
    await expect(casos.executar({ ...dto, requesterId: "intruso" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("o próprio profissional remove o bloqueio recorrente", async () => {
    const { casos, recorrentes } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidadeRecorrente(2, "10:00", "11:00"),
    });
    await casos.executar(dto);
    expect(recorrentes.remover).toHaveBeenCalledWith("ir1", "p1");
  });

  it("o dono da barbearia remove em nome do profissional", async () => {
    const { casos, recorrentes } = montar({
      profissional: profissional(),
      indisponibilidade: indisponibilidadeRecorrente(2, "10:00", "11:00"),
      barbearia: barbearia("dono"),
    });
    await casos.executar({ ...dto, requesterId: "dono" });
    expect(recorrentes.remover).toHaveBeenCalledWith("ir1", "p1");
  });
});
