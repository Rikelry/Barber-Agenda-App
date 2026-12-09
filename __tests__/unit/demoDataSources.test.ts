import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

type Demo = typeof import("@/infra/datasources/demoDataSources");

let mod: Demo;

/** Resolve uma promessa que espera o `demoAtraso` (setTimeout) avançando o relógio falso. */
const entregar = async <T>(p: Promise<T>): Promise<T> => {
  await jest.advanceTimersByTimeAsync(300);
  return p;
};

/** Executa a promessa e devolve o erro lançado (para checar nome/código). */
const capturar = async (p: Promise<unknown>): Promise<{ name?: string; code?: string; message: string }> => {
  try {
    await p;
  } catch (e) {
    return e as { name?: string; code?: string; message: string };
  }
  throw new Error("esperava que a promessa rejeitasse");
};

/**
 * Como `capturar`, mas para promessas que passam por `demoAtraso`: anexa o tratamento de erro
 * antes de avançar o relógio falso (evita rejeição não tratada durante o avanço).
 */
const capturarEmAtraso = async (p: Promise<unknown>): Promise<{ name?: string; code?: string; message: string }> => {
  const capturado = p.then(
    () => undefined,
    (e) => e as { name?: string; code?: string; message: string },
  );
  await jest.advanceTimersByTimeAsync(300);

  const erro = await capturado;
  if (!erro) throw new Error("esperava que a promessa rejeitasse");
  return erro;
};

/** Data "YYYY-MM-DD" daqui a N dias, relativa ao relógio do módulo. */
const dataDaquiA = (dias: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetModules();
  mod = require("@/infra/datasources/demoDataSources") as Demo;
});

afterEach(() => {
  jest.useRealTimers();
});

describe("auxiliares do modo demonstração", () => {
  it("demoAtraso resolve somente depois do tempo programado", async () => {
    let pronto = false;
    const p = mod.demoAtraso().then(() => {
      pronto = true;
    });

    expect(pronto).toBe(false);
    await jest.advanceTimersByTimeAsync(250);
    await p;
    expect(pronto).toBe(true);
  });

  it("demoSomenteLeitura devolve um DomainError de servidor", () => {
    const erro = mod.demoSomenteLeitura();
    expect(erro.name).toBe("DomainError");
    expect(erro.code).toBe("SERVER");
    expect(erro.message).toBe("Indisponível no modo demonstração.");
  });
});

describe("DemoAuthDataSource", () => {
  it("entra como dono quando o e-mail começa com dono", async () => {
    const auth = new mod.DemoAuthDataSource();
    const sessao = await entregar(auth.login("  DONO@DEMO.app "));

    expect(sessao).toBe(mod.DEMO_OWNER_SESSION);
    expect(await auth.refreshToken()).toBe(mod.DEMO_OWNER_SESSION);
  });

  it("entra como barbeiro quando o e-mail começa com barbeiro", async () => {
    const auth = new mod.DemoAuthDataSource();
    const sessao = await entregar(auth.login("barbeiro@demo.app"));

    expect(sessao).toBe(mod.DEMO_BARBER_SESSION);

    const ds = new mod.DemoProfessionalDataSource();
    expect(await ds.listMyWorkplaces()).toHaveLength(2);
  });

  it("entra como cliente de exemplo em qualquer outro e-mail", async () => {
    const auth = new mod.DemoAuthDataSource();
    const sessao = await entregar(auth.login("alguem@demo.app"));

    expect(sessao).toBe(mod.DEMO_SESSION);

    const ds = new mod.DemoProfessionalDataSource();
    expect(await ds.listMyWorkplaces()).toEqual([]);
  });

  it("entrar com Google abre a conta de cliente de exemplo", async () => {
    const auth = new mod.DemoAuthDataSource();
    expect(await entregar(auth.loginWithGoogle())).toBe(mod.DEMO_SESSION);
  });

  it("operações de escrita lançam somente leitura", async () => {
    const auth = new mod.DemoAuthDataSource();
    const tentativas: Array<() => Promise<unknown>> = [
      () => auth.register(),
      () => auth.requestPasswordReset(),
      () => auth.resetPassword(),
    ];

    for (const t of tentativas) {
      expect((await capturar(t())).code).toBe("SERVER");
    }
  });
});

describe("DemoBarbershopDataSource", () => {
  it("lista barbearias, profissionais, serviços e horários", async () => {
    const ds = new mod.DemoBarbershopDataSource();

    expect(await entregar(ds.listBarbershops())).toHaveLength(mod.DEMO_BARBERSHOPS.length);
    expect(await ds.listProfessionals("demo-vintage")).toHaveLength(2);
    expect(await ds.listServices("demo-imperador")).toHaveLength(2);
    expect(await ds.listBusinessHours("demo-don-corleone")).toHaveLength(7);
    expect(await ds.listBusinessHours("inexistente")).toEqual([]);
  });

  it("busca a barbearia por id e lança quando não existe", async () => {
    const ds = new mod.DemoBarbershopDataSource();

    expect(await entregar(ds.getBarbershop("demo-vintage"))).toMatchObject({ id: "demo-vintage" });

    const erro = await capturarEmAtraso(ds.getBarbershop("nao-existe"));
    expect(erro.name).toBe("DomainError");
    expect(erro.code).toBe("NOT_FOUND");
  });

  it("busca o profissional da barbearia e lança quando não existe", async () => {
    const ds = new mod.DemoBarbershopDataSource();

    expect(await ds.getProfessional("demo-vintage", "demo-rafael")).toMatchObject({ id: "demo-rafael" });
    expect((await capturar(ds.getProfessional("demo-vintage", "nao-existe"))).code).toBe("NOT_FOUND");
  });

  it("monta os resumos com serviços e horários", async () => {
    const ds = new mod.DemoBarbershopDataSource();
    const resumos = await entregar(ds.listBarbershopSummaries());

    expect(resumos).toHaveLength(mod.DEMO_BARBERSHOPS.length);
    expect(resumos[0]?.services.length).toBeGreaterThan(0);
    expect(resumos.find((r) => r.barbershop.id === "demo-imperador")?.hours).toHaveLength(1);
  });

  it("resumo de barbearia sem dados devolve listas vazias", async () => {
    const ds = new mod.DemoBarbershopDataSource();
    mod.DEMO_BARBERSHOPS.push({ id: "demo-sem-dados", name: "Sem dados", address: "Rua 0", phone: "0", avatarUrl: null });

    const resumos = await entregar(ds.listBarbershopSummaries());
    const novo = resumos.find((r) => r.barbershop.id === "demo-sem-dados");
    expect(novo?.hours).toEqual([]);
    expect(novo?.services).toEqual([]);
  });

  it("operações de escrita lançam somente leitura", async () => {
    const ds = new mod.DemoBarbershopDataSource();
    const tentativas: Array<() => Promise<unknown>> = [
      () => ds.createBarbershop(),
      () => ds.updateBarbershop(),
      () => ds.saveBusinessHours(),
      () => ds.createProfessional(),
      () => ds.updateProfessional(),
      () => ds.removeProfessional(),
      () => ds.createService(),
      () => ds.updateService(),
    ];

    for (const t of tentativas) {
      expect((await capturar(t())).code).toBe("SERVER");
    }
  });

  it("entra como profissional do dono, atualizando vínculos e papéis", async () => {
    const ds = new mod.DemoBarbershopDataSource();

    const primeiro = await entregar(ds.joinAsProfessional("demo-don-corleone"));
    expect(primeiro).toMatchObject({ id: "demo-ricardo-demo-don-corleone", specialty: null });
    expect(mod.DEMO_OWNER_SESSION.roles).toContain("profissional");

    const segundo = await entregar(ds.joinAsProfessional("demo-vintage", "Barba"));
    expect(segundo.specialty).toBe("Barba");

    const erro = await capturarEmAtraso(ds.joinAsProfessional("demo-don-corleone"));
    expect(erro.code).toBe("VALIDATION");
  });
});

describe("DemoAppointmentDataSource", () => {
  it("lista os agendamentos do cliente logado, sem os campos internos de cliente", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const meus = await entregar(ds.listMine());

    expect(meus.length).toBeGreaterThan(0);
    expect(meus.every((a) => !("clientId" in a))).toBe(true);
  });

  it("cria um pedido pendente quando o horário está livre", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const agendamento = await entregar(
      ds.create({ professionalId: "demo-alessandro", serviceId: "demo-don-corleone-corte", date: dataDaquiA(40), time: "09:00" }),
    );

    expect(agendamento.status).toBe("pending");
    expect(agendamento.serviceName).toBe("Corte de Cabelo Masculino");
  });

  it("recusa criar quando o horário está fora do funcionamento", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const erro = await capturarEmAtraso(
      ds.create({ professionalId: "demo-alessandro", serviceId: "demo-don-corleone-corte", date: dataDaquiA(40), time: "07:00" }),
    );

    expect(erro.code).toBe("VALIDATION");
  });

  it("usa dados padrão quando o cliente atual não é reconhecido e o serviço é desconhecido", async () => {
    const auth = new mod.DemoAuthDataSource();
    await entregar(auth.login("barbeiro@demo.app"));

    const ds = new mod.DemoAppointmentDataSource();
    const agendamento = await entregar(
      ds.create({ professionalId: "demo-alessandro", serviceId: "servico-desconhecido", date: dataDaquiA(41), time: "09:00" }),
    );

    expect(agendamento).toMatchObject({ serviceName: "Serviço", durationMinutes: 30 });
  });

  it("recusa criar para um profissional inexistente", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const erro = await capturarEmAtraso(
      ds.create({ professionalId: "nao-existe", serviceId: "demo-don-corleone-corte", date: dataDaquiA(41), time: "09:00" }),
    );

    expect(erro.code).toBe("VALIDATION");
  });

  it("cancela e remarca um agendamento", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const agenda = new mod.DemoAgendaDataSource();

    await ds.cancel("demo-agendamento-1");
    const remarcado = await ds.reschedule("demo-agendamento-3", dataDaquiA(44), "09:00");

    expect(remarcado.id).toBe("demo-agendamento-3");
    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-1")?.status).toBe("cancelled");
  });

  it("recusa remarcar para um horário indisponível", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const erro = await capturar(ds.reschedule("demo-agendamento-3", dataDaquiA(44), "07:00"));

    expect(erro.code).toBe("VALIDATION");
  });

  it("aceita a proposta sugerida, confirmando o novo horário", async () => {
    const agenda = new mod.DemoAgendaDataSource();
    const cliente = new mod.DemoAppointmentDataSource();

    await agenda.propose("demo-agendamento-4", dataDaquiA(42), "09:00");
    await cliente.acceptProposal("demo-agendamento-4");

    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-4")).toMatchObject({ status: "confirmed", proposal: null });
  });

  it("recusa a proposta sugerida, cancelando o agendamento", async () => {
    const agenda = new mod.DemoAgendaDataSource();
    const cliente = new mod.DemoAppointmentDataSource();

    await agenda.propose("demo-agendamento-5", dataDaquiA(43), "09:00");
    await cliente.rejectProposal("demo-agendamento-5");

    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-5")).toMatchObject({ status: "cancelled", proposal: null });
  });

  it("recusa responder a proposta quando não há horário sugerido", async () => {
    const cliente = new mod.DemoAppointmentDataSource();

    expect((await capturar(cliente.acceptProposal("demo-agendamento-1"))).code).toBe("VALIDATION");
    expect((await capturar(cliente.rejectProposal("demo-agendamento-1"))).code).toBe("VALIDATION");
  });

  it("lista os horários livres", async () => {
    const ds = new mod.DemoAppointmentDataSource();
    const livres = await ds.listAvailableSlots("demo-don-corleone", "demo-alessandro", "demo-don-corleone-corte", dataDaquiA(45));

    expect(livres).toContain("09:00");
  });
});

describe("DemoAgendaDataSource", () => {
  it("lista a agenda do profissional e da barbearia", async () => {
    const auth = new mod.DemoAuthDataSource();
    await entregar(auth.login("barbeiro@demo.app"));
    const agenda = new mod.DemoAgendaDataSource();

    const todas = await entregar(agenda.list({ kind: "professional" }));
    expect(todas.length).toBeGreaterThan(0);
    expect(todas.every((a) => ["demo-alessandro", "demo-alessandro-vintage"].includes(a.professionalId))).toBe(true);

    const vintage = await entregar(agenda.list({ kind: "professional", barbershopId: "demo-vintage" }));
    expect(vintage.every((a) => a.professionalId === "demo-alessandro-vintage")).toBe(true);

    const don = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(don.every((a) => a.barbershopId === "demo-don-corleone")).toBe(true);
    expect(don.every((a) => !("clientId" in a))).toBe(true);
  });

  it("sugere horário apenas para pedido pendente e disponível", async () => {
    const agenda = new mod.DemoAgendaDataSource();

    expect((await capturar(agenda.propose("demo-agendamento-1", dataDaquiA(46), "09:00"))).code).toBe("VALIDATION");
    expect((await capturar(agenda.propose("demo-agendamento-4", dataDaquiA(46), "07:00"))).code).toBe("VALIDATION");

    await agenda.propose("demo-agendamento-4", dataDaquiA(46), "09:00");
    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-4")?.status).toBe("awaiting_client");
  });

  it("considera o horário sugerido como reservado", async () => {
    const agenda = new mod.DemoAgendaDataSource();
    const data = dataDaquiA(48);
    await agenda.propose("demo-agendamento-4", data, "09:00");

    const livres = await agenda.listAvailableSlots("demo-don-corleone", "demo-alessandro", "demo-don-corleone-corte", data);
    expect(livres).not.toContain("09:00");
    expect(livres).toContain("11:00");
  });

  it("conduz o ciclo de vida do agendamento", async () => {
    const agenda = new mod.DemoAgendaDataSource();

    await agenda.start("demo-agendamento-4");
    await agenda.noShow("demo-agendamento-4");
    await agenda.approve("demo-agendamento-4");
    await agenda.reject("demo-agendamento-4", "  sem vaga  ");
    await agenda.complete("demo-agendamento-4");
    await agenda.cancel("demo-agendamento-4");

    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-4")).toMatchObject({ status: "cancelled", rejectionReason: "sem vaga" });
  });

  it("recusa sem motivo gravando null", async () => {
    const agenda = new mod.DemoAgendaDataSource();
    await agenda.reject("demo-agendamento-4");

    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-4")?.rejectionReason).toBeNull();
  });

  it("lança quando o agendamento não existe", async () => {
    const agenda = new mod.DemoAgendaDataSource();

    const erro = await capturar(agenda.approve("demo-agendamento-inexistente"));
    expect(erro.name).toBe("DomainError");
    expect(erro.code).toBe("NOT_FOUND");
  });

  it("remarca um agendamento confirmado", async () => {
    const agenda = new mod.DemoAgendaDataSource();
    await agenda.reschedule("demo-agendamento-3", dataDaquiA(47), "09:00");

    const lista = await entregar(agenda.list({ kind: "barbershop", barbershopId: "demo-don-corleone" }));
    expect(lista.find((a) => a.id === "demo-agendamento-3")?.status).toBe("confirmed");
  });
});

describe("DemoProfessionalDataSource", () => {
  const entrarComoBarbeiro = async () => {
    const auth = new mod.DemoAuthDataSource();
    await entregar(auth.login("barbeiro@demo.app"));
  };

  it("devolve o profissional logado e seus vínculos", async () => {
    await entrarComoBarbeiro();
    const ds = new mod.DemoProfessionalDataSource();

    expect(await ds.getMe()).toMatchObject({ professionalId: "demo-alessandro" });
    expect(await ds.getMe("demo-vintage")).toMatchObject({ professionalId: "demo-alessandro-vintage" });
    expect(await ds.listMyWorkplaces()).toHaveLength(2);
  });

  it("lança quando o usuário não atende na barbearia pedida", async () => {
    await entrarComoBarbeiro();
    const ds = new mod.DemoProfessionalDataSource();

    expect((await capturar(ds.getMe("demo-imperador"))).code).toBe("NOT_FOUND");
  });

  it("lança quando não há vínculo de profissional", async () => {
    const ds = new mod.DemoProfessionalDataSource();
    expect((await capturar(ds.getMe())).code).toBe("NOT_FOUND");
  });

  it("lista a própria agenda, concluindo e cancelando agendamentos", async () => {
    await entrarComoBarbeiro();
    const ds = new mod.DemoProfessionalDataSource();

    const agenda = await ds.listMyAgenda();
    expect(agenda.length).toBeGreaterThan(0);
    expect(agenda.every((a) => typeof a.serviceId === "string")).toBe(true);

    await ds.completeAppointment(agenda[0]!.id);
    await ds.cancelAppointment("demo-agendamento-6");
  });

  it("gerencia bloqueios pontuais", async () => {
    await entrarComoBarbeiro();
    const ds = new mod.DemoProfessionalDataSource();
    const quem = { professionalId: "demo-alessandro", barbershopId: "demo-don-corleone" };

    expect(await ds.listUnavailabilities()).toEqual([]);

    await ds.addUnavailability(quem, new Date(2026, 0, 1), new Date(2026, 0, 2), "Consulta");
    await ds.addUnavailability(quem, new Date(2026, 0, 3), new Date(2026, 0, 4));

    const lista = await ds.listUnavailabilities();
    expect(lista).toHaveLength(2);
    expect(lista[0]?.reason).toBe("Consulta");
    expect(lista[1]?.reason).toBeNull();

    await ds.removeUnavailability(quem, lista[0]!.id);
    expect(await ds.listUnavailabilities()).toHaveLength(1);
  });

  it("gerencia bloqueios recorrentes", async () => {
    await entrarComoBarbeiro();
    const ds = new mod.DemoProfessionalDataSource();
    const quem = { professionalId: "demo-alessandro", barbershopId: "demo-don-corleone" };

    await ds.addRecurringUnavailability(quem, 1, "12:00", "13:00", "Almoço");
    await ds.addRecurringUnavailability(quem, 2, "12:00", "13:00");

    const lista = await ds.listRecurringUnavailabilities();
    expect(lista).toHaveLength(2);
    expect(lista[0]?.reason).toBe("Almoço");
    expect(lista[1]?.reason).toBeNull();

    await ds.removeRecurringUnavailability(quem, lista[1]!.id);
    expect(await ds.listRecurringUnavailabilities()).toHaveLength(1);
  });
});

describe("DemoPortfolioDataSource", () => {
  it("lista por profissional, barbearia e destaques", async () => {
    const ds = new mod.DemoPortfolioDataSource();

    expect(await ds.listMine()).toEqual([]);
    expect((await ds.listByProfessional("demo-alessandro")).every((f) => f.professionalId === "demo-alessandro")).toBe(true);
    expect((await ds.listByBarbershop("demo-vintage")).every((f) => f.barbershopId === "demo-vintage")).toBe(true);
    expect(await entregar(ds.listFeatured())).toHaveLength(mod.DEMO_PORTFOLIO.length);
  });

  it("operações de escrita lançam somente leitura", async () => {
    const ds = new mod.DemoPortfolioDataSource();
    const tentativas: Array<() => Promise<unknown>> = [() => ds.publish(), () => ds.remove(), () => ds.report()];

    for (const t of tentativas) {
      expect((await capturar(t())).code).toBe("SERVER");
    }
  });
});

describe("DemoUserDataSource", () => {
  it("devolve e atualiza os dados do usuário logado", async () => {
    const ds = new mod.DemoUserDataSource();

    expect(await entregar(ds.getCurrentUser())).toMatchObject({ id: "demo-felipe" });

    const atualizado = await entregar(ds.updateProfile({ name: "Felipe Novo", phone: "11900000000" }));
    expect(atualizado).toMatchObject({ name: "Felipe Novo", phone: "11900000000" });
    expect(await entregar(ds.getCurrentUser())).toMatchObject({ name: "Felipe Novo" });
  });

  it("alterar senha e excluir conta lançam somente leitura", async () => {
    const ds = new mod.DemoUserDataSource();

    expect((await capturar(ds.changePassword())).code).toBe("SERVER");
    expect((await capturar(ds.deleteAccount())).code).toBe("SERVER");
  });
});
