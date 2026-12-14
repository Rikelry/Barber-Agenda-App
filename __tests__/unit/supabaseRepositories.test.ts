import { beforeEach, describe, expect, it, jest } from "@jest/globals";

type ErroFake = { message: string; code?: string };
type RespostaFake = { data: unknown; error: ErroFake | null; count?: number | null };

interface BuilderFake {
  insert: (v: unknown) => BuilderFake;
  update: (v: unknown) => BuilderFake;
  delete: () => BuilderFake;
  select: (c?: unknown, o?: unknown) => BuilderFake;
  eq: (c: string, v: unknown) => BuilderFake;
  neq: (c: string, v: unknown) => BuilderFake;
  is: (c: string, v: unknown) => BuilderFake;
  in: (c: string, v: unknown) => BuilderFake;
  lt: (c: string, v: unknown) => BuilderFake;
  gt: (c: string, v: unknown) => BuilderFake;
  order: (c: string, o?: unknown) => BuilderFake;
  limit: (n: number) => Promise<RespostaFake>;
  single: () => Promise<RespostaFake>;
  maybeSingle: () => Promise<RespostaFake>;
  then: (onF: (r: RespostaFake) => unknown) => Promise<unknown>;
}

/**
 * Estado do cliente Supabase fake. A fila é entregue por ordem de criação de query: cada
 * `supabase.from(...)` consome a próxima resposta — assim dá para cobrir os métodos que fazem
 * mais de uma consulta em sequência.
 */
const mockEstado = {
  fila: [] as RespostaFake[],
  rpc: { data: null, error: null } as RespostaFake,
  chamadas: [] as Array<{ metodo: string; args: unknown[] }>,
};

const mockCriarBuilder = (resposta: RespostaFake): BuilderFake => {
  const registrar = (metodo: string, ...args: unknown[]): BuilderFake => {
    mockEstado.chamadas.push({ metodo, args });
    return builder;
  };
  const builder: BuilderFake = {
    insert: (v) => registrar("insert", v),
    update: (v) => registrar("update", v),
    delete: () => registrar("delete"),
    select: (c, o) => registrar("select", c, o),
    eq: (c, v) => registrar("eq", c, v),
    neq: (c, v) => registrar("neq", c, v),
    is: (c, v) => registrar("is", c, v),
    in: (c, v) => registrar("in", c, v),
    lt: (c, v) => registrar("lt", c, v),
    gt: (c, v) => registrar("gt", c, v),
    order: (c, o) => registrar("order", c, o),
    limit: () => Promise.resolve(resposta),
    single: () => Promise.resolve(resposta),
    maybeSingle: () => Promise.resolve(resposta),
    then: (onF) => Promise.resolve(resposta).then(onF),
  };
  return builder;
};

jest.mock("@/infra/database/supabase", () => ({
  supabase: {
    from: (tabela: string) => {
      mockEstado.chamadas.push({ metodo: "from", args: [tabela] });
      return mockCriarBuilder(mockEstado.fila.shift() ?? { data: null, error: null });
    },
    rpc: (nome: string, params: unknown) => {
      mockEstado.chamadas.push({ metodo: "rpc", args: [nome, params] });
      return Promise.resolve(mockEstado.rpc);
    },
  },
}));

const { SupabaseUsuarioRepository } = require("@/infra/datasources/SupabaseUsuarioRepository") as typeof import("@/infra/datasources/SupabaseUsuarioRepository");
const { SupabaseBarbeariaRepository } = require("@/infra/datasources/SupabaseBarbeariaRepository") as typeof import("@/infra/datasources/SupabaseBarbeariaRepository");
const { SupabaseBusinessHoursRepository } = require("@/infra/datasources/SupabaseBusinessHoursRepository") as typeof import("@/infra/datasources/SupabaseBusinessHoursRepository");
const { SupabaseIndisponibilidadeRepository } = require("@/infra/datasources/SupabaseIndisponibilidadeRepository") as typeof import("@/infra/datasources/SupabaseIndisponibilidadeRepository");
const { SupabaseIndisponibilidadeRecorrenteRepository } = require("@/infra/datasources/SupabaseIndisponibilidadeRecorrenteRepository") as typeof import("@/infra/datasources/SupabaseIndisponibilidadeRecorrenteRepository");
const { SupabasePortfolioRepository } = require("@/infra/datasources/SupabasePortfolioRepository") as typeof import("@/infra/datasources/SupabasePortfolioRepository");
const { SupabaseProfissionalRepository } = require("@/infra/datasources/SupabaseProfissionalRepository") as typeof import("@/infra/datasources/SupabaseProfissionalRepository");
const { SupabaseServicoRepository } = require("@/infra/datasources/SupabaseServicoRepository") as typeof import("@/infra/datasources/SupabaseServicoRepository");
const { SupabaseAgendamentoRepository } = require("@/infra/datasources/SupabaseAgendamentoRepository") as typeof import("@/infra/datasources/SupabaseAgendamentoRepository");
const { SupabasePasswordResetTokenRepository } = require("@/infra/datasources/SupabasePasswordResetTokenRepository") as typeof import("@/infra/datasources/SupabasePasswordResetTokenRepository");
const { SupabaseDenunciaBarbeariaRepository } = require("@/infra/datasources/SupabaseDenunciaBarbeariaRepository") as typeof import("@/infra/datasources/SupabaseDenunciaBarbeariaRepository");

const ok = (data: unknown): RespostaFake => ({ data, error: null });
const okComContagem = (data: unknown, count: number | null): RespostaFake => ({ data, error: null, count });
const falha = (message: string, code?: string): RespostaFake => ({ data: null, error: code === undefined ? { message } : { message, code } });
const fila = (...respostas: RespostaFake[]) => {
  mockEstado.fila = respostas;
};
const chamada = (metodo: string) => [...mockEstado.chamadas].reverse().find((c) => c.metodo === metodo);
const payloadDe = (metodo: string) => chamada(metodo)?.args[0] as Record<string, unknown>;

beforeEach(() => {
  mockEstado.fila = [];
  mockEstado.rpc = { data: null, error: null };
  mockEstado.chamadas = [];
});

describe("SupabaseUsuarioRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "u1",
    name: "Ana",
    email: "a@b.com",
    phone: "119",
    password_hash: "hash",
    role: "cliente",
    avatar_url: null,
    google_id: null,
    name_edited_at: null,
    avatar_edited_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "u1",
    name: "Ana",
    email: "a@b.com",
    phone: "119",
    passwordHash: "hash",
    role: "cliente",
    avatarUrl: null,
    googleId: null,
    nameEditedAt: null,
    avatarEditedAt: null,
    isAdmin: false,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-02T00:00:00Z",
  };

  it("cria o usuário mapeando a linha e envia os campos opcionais informados", async () => {
    fila(ok(linha({ avatar_url: "http://a", google_id: "g1", name_edited_at: "2026-01-01T00:00:00Z", avatar_edited_at: "2026-01-02T00:00:00Z" })));
    const usuario = await new SupabaseUsuarioRepository().criar({
      name: "Ana",
      email: "a@b.com",
      phone: "119",
      passwordHash: "hash",
      role: "cliente",
      avatarUrl: "http://a",
      googleId: "g1",
      nameEditedAt: "2026-01-01T00:00:00Z",
      avatarEditedAt: "2026-01-02T00:00:00Z",
    });

    expect(usuario).toEqual({
      ...esperado,
      avatarUrl: "http://a",
      googleId: "g1",
      nameEditedAt: "2026-01-01T00:00:00Z",
      avatarEditedAt: "2026-01-02T00:00:00Z",
    });
    expect(chamada("from")?.args[0]).toBe("users");
    expect(payloadDe("insert")).toMatchObject({ avatar_url: "http://a", google_id: "g1" });
  });

  it("cria o usuário sem os campos opcionais", async () => {
    fila(ok(linha()));
    await new SupabaseUsuarioRepository().criar({
      name: "Ana",
      email: "a@b.com",
      phone: "119",
      passwordHash: "hash",
      role: "cliente",
      avatarUrl: null,
      googleId: null,
      nameEditedAt: null,
      avatarEditedAt: null,
    });

    const payload = payloadDe("insert");
    expect(payload).not.toHaveProperty("avatar_url");
    expect(payload).not.toHaveProperty("google_id");
  });

  it("lança erro ao criar usuário", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseUsuarioRepository().criar({
        name: "Ana",
        email: "a@b.com",
        phone: "119",
        passwordHash: "hash",
        role: "cliente",
        avatarUrl: null,
        googleId: null,
        nameEditedAt: null,
        avatarEditedAt: null,
      })
    ).rejects.toThrow("Erro ao criar usuário: boom");
  });

  it("busca por id, e-mail e googleId, devolvendo null quando não encontra", async () => {
    const repo = new SupabaseUsuarioRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("u1")).toEqual(esperado);

    fila(ok(null));
    expect(await repo.buscarPorEmail("a@b.com")).toBeNull();

    fila(ok(linha({ google_id: "g1" })));
    expect(await repo.buscarPorGoogleId("g1")).toMatchObject({ googleId: "g1" });
  });

  it("lança erro nas buscas por id, e-mail e googleId", async () => {
    const repo = new SupabaseUsuarioRepository();

    fila(falha("x"));
    await expect(repo.buscarPorId("u1")).rejects.toThrow("Erro ao buscar usuário por id: x");

    fila(falha("y"));
    await expect(repo.buscarPorEmail("a@b.com")).rejects.toThrow("Erro ao buscar usuário por e-mail: y");

    fila(falha("z"));
    await expect(repo.buscarPorGoogleId("g1")).rejects.toThrow("Erro ao buscar usuário por googleId: z");
  });

  it("atualiza o usuário enviando apenas os campos definidos", async () => {
    fila(ok(linha({ name: "Bea", role: "owner" })));
    const usuario = await new SupabaseUsuarioRepository().atualizar("u1", {
      name: "Bea",
      phone: "118",
      role: "owner",
      avatarUrl: "http://a",
      googleId: "g1",
      nameEditedAt: "2026-01-05T00:00:00Z",
      avatarEditedAt: "2026-01-06T00:00:00Z",
    });

    expect(usuario).toMatchObject({ name: "Bea", role: "owner" });
    expect(payloadDe("update")).toMatchObject({ name: "Bea", role: "owner", avatar_url: "http://a" });
  });

  it("atualiza o usuário sem campos e apenas marca updated_at", async () => {
    fila(ok(linha()));
    await new SupabaseUsuarioRepository().atualizar("u1", {});

    const payload = payloadDe("update");
    expect(payload).toHaveProperty("updated_at");
    expect(payload).not.toHaveProperty("name");
  });

  it("lança erro ao atualizar usuário", async () => {
    fila(falha("nope"));
    await expect(new SupabaseUsuarioRepository().atualizar("u1", { name: "Bea" })).rejects.toThrow(
      "Erro ao atualizar usuário: nope"
    );
  });

  it("mapeia password_hash nulo e cobre as buscas sem resultado", async () => {
    const repo = new SupabaseUsuarioRepository();

    fila(ok(linha({ password_hash: null })));
    expect(await repo.buscarPorId("u1")).toMatchObject({ passwordHash: null });

    fila(ok(null));
    expect(await repo.buscarPorId("u1")).toBeNull();

    fila(ok(linha()));
    expect(await repo.buscarPorEmail("a@b.com")).toMatchObject({ id: "u1" });

    fila(ok(null));
    expect(await repo.buscarPorGoogleId("g1")).toBeNull();
  });

  it("atualiza a senha quando passwordHash é informado", async () => {
    fila(ok(linha()));
    await new SupabaseUsuarioRepository().atualizar("u1", { passwordHash: "nova-hash" });
    expect(payloadDe("update")).toMatchObject({ password_hash: "nova-hash" });
  });

  it("exclui a conta chamando a rpc e propaga o erro", async () => {
    const repo = new SupabaseUsuarioRepository();

    await repo.deletar("u1");
    expect(chamada("rpc")?.args).toEqual(["excluir_conta", { p_user_id: "u1" }]);

    mockEstado.rpc = falha("sem permissao");
    await expect(repo.deletar("u1")).rejects.toThrow("Erro ao excluir conta: sem permissao");
  });
});

describe("SupabaseBarbeariaRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "b1",
    name: "Barbearia",
    address: "Rua 1",
    phone: "119",
    owner_id: "o1",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "b1",
    name: "Barbearia",
    address: "Rua 1",
    phone: "119",
    ownerId: "o1",
    avatarUrl: null,
    moderationStatus: "aprovada",
    reviewedAt: null,
    rejectionReason: null,
    lastWarning: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-02T00:00:00Z",
  };

  it("registra o aviso e devolve a barbearia com o último aviso (issue #47)", async () => {
    fila(
      ok(
        linha({
          last_warning_guideline: "fraude",
          last_warning_message: "Endereço falso",
          last_warned_at: "2026-12-11T10:00:00Z",
        }),
      ),
    );
    const barbearia = await new SupabaseBarbeariaRepository().registrarAviso("b1", {
      diretriz: "fraude",
      mensagem: "Endereço falso",
      em: "2026-12-11T10:00:00Z",
    });

    expect(barbearia.lastWarning).toEqual({ diretriz: "fraude", mensagem: "Endereço falso", em: "2026-12-11T10:00:00Z" });
    expect(payloadDe("update")).toMatchObject({
      last_warning_guideline: "fraude",
      last_warning_message: "Endereço falso",
      last_warned_at: "2026-12-11T10:00:00Z",
    });
  });

  it("cria a barbearia com avatar", async () => {
    fila(ok(linha({ avatar_url: "http://foto" })));
    const barbearia = await new SupabaseBarbeariaRepository().criar({
      name: "Barbearia",
      address: "Rua 1",
      phone: "119",
      ownerId: "o1",
      avatarUrl: "http://foto",
    });

    expect(barbearia).toEqual({ ...esperado, avatarUrl: "http://foto" });
    expect(payloadDe("insert")).toMatchObject({ owner_id: "o1", avatar_url: "http://foto" });
  });

  it("cria a barbearia sem avatar", async () => {
    fila(ok(linha()));
    await new SupabaseBarbeariaRepository().criar({ name: "Barbearia", address: "Rua 1", phone: "119", ownerId: "o1" });
    expect(payloadDe("insert")).toMatchObject({ avatar_url: null });
  });

  it("lança erro ao criar barbearia", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseBarbeariaRepository().criar({ name: "B", address: "R", phone: "1", ownerId: "o1" })
    ).rejects.toThrow("Erro ao criar barbearia: boom");
  });

  it("busca por ownerId e por id, devolvendo null quando não encontra", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorOwnerId("o1")).toEqual(esperado);

    fila(ok(null));
    expect(await repo.buscarPorId("b1")).toBeNull();
  });

  it("devolve null quando o owner não tem barbearia e mapeia a busca por id", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(ok(null));
    expect(await repo.buscarPorOwnerId("o1")).toBeNull();

    fila(ok(linha()));
    expect(await repo.buscarPorId("b1")).toEqual(esperado);
  });

  it("lança erro nas buscas de barbearia", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(falha("x"));
    await expect(repo.buscarPorOwnerId("o1")).rejects.toThrow("Erro ao buscar barbearia por ownerId: x");

    fila(falha("y"));
    await expect(repo.buscarPorId("b1")).rejects.toThrow("Erro ao buscar barbearia por id: y");
  });

  it("verifica se o owner tem barbearia pela contagem", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(okComContagem(null, 2));
    expect(await repo.existePorOwnerId("o1")).toBe(true);

    fila(okComContagem(null, 0));
    expect(await repo.existePorOwnerId("o1")).toBe(false);

    fila(okComContagem(null, null));
    expect(await repo.existePorOwnerId("o1")).toBe(false);
  });

  it("lança erro ao checar barbearias do owner", async () => {
    fila(falha("x"));
    await expect(new SupabaseBarbeariaRepository().existePorOwnerId("o1")).rejects.toThrow(
      "Erro ao checar barbearias do owner: x"
    );
  });

  it("lista as barbearias e devolve vazio quando não há linhas", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(ok([linha(), linha({ id: "b2" })]));
    expect(await repo.listar()).toHaveLength(2);

    fila(ok(null));
    expect(await repo.listar()).toEqual([]);
  });

  it("lança erro ao listar barbearias", async () => {
    fila(falha("x"));
    await expect(new SupabaseBarbeariaRepository().listar()).rejects.toThrow("Erro ao listar barbearias: x");
  });

  it("atualiza apenas os campos definidos e propaga o erro", async () => {
    const repo = new SupabaseBarbeariaRepository();

    fila(ok(linha({ name: "Nova" })));
    await repo.atualizar("b1", { name: "Nova", avatarUrl: "http://foto" });
    expect(payloadDe("update")).toMatchObject({ name: "Nova", avatar_url: "http://foto", updated_at: expect.any(String) });

    fila(ok(linha({ address: "Rua 2" })));
    await repo.atualizar("b1", { address: "Rua 2" });
    expect(payloadDe("update")).toMatchObject({ address: "Rua 2" });

    fila(falha("x"));
    await expect(repo.atualizar("b1", { phone: "1" })).rejects.toThrow("Erro ao atualizar barbearia: x");
  });
});

describe("SupabaseBusinessHoursRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "h1",
    barbershop_id: "b1",
    day_of_week: 1,
    open_time: "09:00",
    close_time: "18:00",
    ...extra,
  });
  const esperado = { id: "h1", barbershopId: "b1", dayOfWeek: 1, openTime: "09:00", closeTime: "18:00" };

  it("salva o horário de funcionamento", async () => {
    fila(ok(linha()));
    const horario = await new SupabaseBusinessHoursRepository().salvar({
      barbershopId: "b1",
      dayOfWeek: 1,
      openTime: "09:00",
      closeTime: "18:00",
    });

    expect(horario).toEqual(esperado);
    expect(payloadDe("insert")).toMatchObject({ barbershop_id: "b1", day_of_week: 1 });
  });

  it("lança erro ao salvar horário", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseBusinessHoursRepository().salvar({ barbershopId: "b1", dayOfWeek: 1, openTime: "09:00", closeTime: "18:00" })
    ).rejects.toThrow("Erro ao salvar horário de funcionamento: boom");
  });

  it("lista por barbearia e devolve vazio quando não há linhas", async () => {
    const repo = new SupabaseBusinessHoursRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorBarbeariaId("b1")).toEqual([esperado]);

    fila(ok(null));
    expect(await repo.listarPorBarbeariaId("b1")).toEqual([]);
  });

  it("lança erro ao listar horários da barbearia", async () => {
    fila(falha("x"));
    await expect(new SupabaseBusinessHoursRepository().listarPorBarbeariaId("b1")).rejects.toThrow(
      "Erro ao listar horários da barbearia: x"
    );
  });

  it("lista por várias barbearias, atalhando a lista vazia", async () => {
    const repo = new SupabaseBusinessHoursRepository();

    mockEstado.chamadas = [];
    expect(await repo.listarPorBarbeariaIds([])).toEqual([]);
    expect(mockEstado.chamadas).toEqual([]);

    fila(ok([linha(), linha({ id: "h2" })]));
    expect(await repo.listarPorBarbeariaIds(["b1", "b2"])).toHaveLength(2);

    fila(ok(null));
    expect(await repo.listarPorBarbeariaIds(["b1"])).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorBarbeariaIds(["b1"])).rejects.toThrow("Erro ao listar horários das barbearias: x");
  });

  it("atualiza o horário e propaga o erro", async () => {
    const repo = new SupabaseBusinessHoursRepository();

    fila(ok(linha({ open_time: "10:00" })));
    await repo.atualizar("h1", { openTime: "10:00", dayOfWeek: 2, closeTime: "20:00" });
    expect(payloadDe("update")).toMatchObject({ open_time: "10:00", day_of_week: 2, close_time: "20:00" });

    fila(ok(linha()));
    await repo.atualizar("h1", {});
    expect(payloadDe("update")).toEqual({});

    fila(falha("x"));
    await expect(repo.atualizar("h1", { openTime: "10:00" })).rejects.toThrow("Erro ao atualizar horário de funcionamento: x");
  });
});

describe("SupabaseIndisponibilidadeRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "i1",
    professional_id: "p1",
    starts_at: "2026-02-01T10:00:00Z",
    ends_at: "2026-02-01T11:00:00Z",
    reason: "Almoço",
    created_at: "2026-01-30T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "i1",
    professionalId: "p1",
    startsAt: "2026-02-01T10:00:00Z",
    endsAt: "2026-02-01T11:00:00Z",
    reason: "Almoço",
    createdAt: "2026-01-30T00:00:00Z",
  };

  it("cria a indisponibilidade", async () => {
    fila(ok(linha()));
    const item = await new SupabaseIndisponibilidadeRepository().criar({
      professionalId: "p1",
      startsAt: "2026-02-01T10:00:00Z",
      endsAt: "2026-02-01T11:00:00Z",
      reason: "Almoço",
    });

    expect(item).toEqual(esperado);
    expect(payloadDe("insert")).toMatchObject({ professional_id: "p1" });
  });

  it("lança erro ao criar indisponibilidade", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseIndisponibilidadeRepository().criar({
        professionalId: "p1",
        startsAt: "a",
        endsAt: "b",
        reason: null,
      })
    ).rejects.toThrow("Erro ao criar indisponibilidade: boom");
  });

  it("remove a indisponibilidade e propaga o erro", async () => {
    const repo = new SupabaseIndisponibilidadeRepository();

    await repo.remover("i1", "p1");
    expect(chamada("delete")?.metodo).toBe("delete");

    mockEstado.fila = [falha("x")];
    await expect(repo.remover("i1", "p1")).rejects.toThrow("Erro ao remover indisponibilidade: x");
  });

  it("busca por id devolvendo null quando não encontra", async () => {
    const repo = new SupabaseIndisponibilidadeRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("i1", "p1")).toEqual(esperado);

    fila(ok(null));
    expect(await repo.buscarPorId("i1", "p1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("i1", "p1")).rejects.toThrow("Erro ao buscar indisponibilidade por id: x");
  });

  it("lista por profissional e verifica conflito", async () => {
    const repo = new SupabaseIndisponibilidadeRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorProfissional("p1")).toEqual([esperado]);

    fila(ok(null));
    expect(await repo.listarPorProfissional("p1")).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorProfissional("p1")).rejects.toThrow("Erro ao listar indisponibilidades do profissional: x");

    fila(ok([{ id: "i1" }]));
    expect(await repo.existeConflito("p1", "a", "b")).toBe(true);

    fila(ok([]));
    expect(await repo.existeConflito("p1", "a", "b")).toBe(false);

    fila(ok(null));
    expect(await repo.existeConflito("p1", "a", "b")).toBe(false);

    fila(falha("x"));
    await expect(repo.existeConflito("p1", "a", "b")).rejects.toThrow("Erro ao verificar conflito de indisponibilidade: x");
  });
});

describe("SupabaseIndisponibilidadeRecorrenteRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "r1",
    professional_id: "p1",
    day_of_week: 1,
    start_time: "12:00",
    end_time: "13:00",
    reason: "Almoço",
    created_at: "2026-01-30T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "r1",
    professionalId: "p1",
    dayOfWeek: 1,
    startTime: "12:00",
    endTime: "13:00",
    reason: "Almoço",
    createdAt: "2026-01-30T00:00:00Z",
  };

  it("cria e mapeia a indisponibilidade recorrente", async () => {
    fila(ok(linha()));
    const item = await new SupabaseIndisponibilidadeRecorrenteRepository().criar({
      professionalId: "p1",
      dayOfWeek: 1,
      startTime: "12:00",
      endTime: "13:00",
      reason: "Almoço",
    });

    expect(item).toEqual(esperado);
    expect(payloadDe("insert")).toMatchObject({ day_of_week: 1 });
  });

  it("lança erro ao criar recorrência", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseIndisponibilidadeRecorrenteRepository().criar({ professionalId: "p1", dayOfWeek: 1, startTime: "a", endTime: "b", reason: null })
    ).rejects.toThrow("Erro ao criar indisponibilidade recorrente: boom");
  });

  it("remove a recorrência e propaga o erro", async () => {
    const repo = new SupabaseIndisponibilidadeRecorrenteRepository();

    await repo.remover("r1", "p1");
    expect(chamada("delete")?.metodo).toBe("delete");

    mockEstado.fila = [falha("x")];
    await expect(repo.remover("r1", "p1")).rejects.toThrow("Erro ao remover indisponibilidade recorrente: x");
  });

  it("busca por id devolvendo null quando não encontra", async () => {
    const repo = new SupabaseIndisponibilidadeRecorrenteRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("r1", "p1")).toEqual(esperado);

    fila(ok(null));
    expect(await repo.buscarPorId("r1", "p1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("r1", "p1")).rejects.toThrow("Erro ao buscar indisponibilidade recorrente por id: x");
  });

  it("lista por profissional e verifica conflito", async () => {
    const repo = new SupabaseIndisponibilidadeRecorrenteRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorProfissional("p1")).toEqual([esperado]);

    fila(ok(null));
    expect(await repo.listarPorProfissional("p1")).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorProfissional("p1")).rejects.toThrow("Erro ao listar indisponibilidades recorrentes do profissional: x");

    fila(ok([{ id: "r1" }]));
    expect(await repo.existeConflito("p1", 1, "a", "b")).toBe(true);

    fila(ok([]));
    expect(await repo.existeConflito("p1", 1, "a", "b")).toBe(false);

    fila(ok(null));
    expect(await repo.existeConflito("p1", 1, "a", "b")).toBe(false);

    fila(falha("x"));
    await expect(repo.existeConflito("p1", 1, "a", "b")).rejects.toThrow(
      "Erro ao verificar conflito de indisponibilidade recorrente: x"
    );
  });
});

describe("SupabasePortfolioRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "f1",
    professional_id: "p1",
    image_url: "http://img",
    caption: "Corte",
    service_id: "s1",
    featured: true,
    created_at: "2026-01-01T00:00:00Z",
    services: { name: "Corte" },
    professionals: { barbershop_id: "b1", users: { name: "João" } },
    ...extra,
  });

  it("mapeia as fotos com os dados dos joins", async () => {
    fila(ok([linha()]));
    const fotos = await new SupabasePortfolioRepository().listarPorProfissional("p1");

    expect(fotos[0]).toMatchObject({
      id: "f1",
      professionalId: "p1",
      imageUrl: "http://img",
      caption: "Corte",
      serviceId: "s1",
      featured: true,
      serviceName: "Corte",
      professionalName: "João",
      barbershopId: "b1",
    });
  });

  it("mapeia joins em formato de lista e valores ausentes com os padrões", async () => {
    fila(
      ok([
        linha({ services: [{ name: "Barba" }], professionals: [{ barbershop_id: "b2", users: [{ name: "Leo" }] }], featured: null, caption: null, service_id: null }),
        linha({ id: "f2", professionals: null, services: null }),
      ])
    );
    const fotos = await new SupabasePortfolioRepository().listarPorProfissional("p1");

    expect(fotos[0]).toMatchObject({ caption: null, serviceId: null, featured: false, serviceName: "Barba", professionalName: "Leo", barbershopId: "b2" });
    expect(fotos[1]).toMatchObject({ serviceName: null, professionalName: "", barbershopId: "" });
  });

  it("lança erro nas listagens de portfólio", async () => {
    const repo = new SupabasePortfolioRepository();

    fila(falha("a"));
    await expect(repo.listarPorProfissional("p1")).rejects.toThrow("Erro ao listar portfólio: a");

    fila(falha("b"));
    await expect(repo.listarPorBarbearia("b1")).rejects.toThrow("Erro ao listar fotos da barbearia: b");

    fila(falha("c"));
    await expect(repo.listarDestaques(10)).rejects.toThrow("Erro ao listar inspirações: c");
  });

  it("lista as fotos da barbearia e os destaques, tolerando lista vazia", async () => {
    const repo = new SupabasePortfolioRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorBarbearia("b1")).toHaveLength(1);

    fila(ok(null));
    expect(await repo.listarDestaques(5)).toEqual([]);

    fila(ok(null));
    expect(await repo.listarPorProfissional("p1")).toEqual([]);

    fila(ok(null));
    expect(await repo.listarPorBarbearia("b1")).toEqual([]);
  });

  it("busca por id devolvendo null quando não encontra", async () => {
    const repo = new SupabasePortfolioRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("f1")).toMatchObject({ id: "f1" });

    fila(ok(null));
    expect(await repo.buscarPorId("f1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("f1")).rejects.toThrow("Erro ao buscar foto: x");
  });

  it("cria a foto e propaga o erro", async () => {
    const repo = new SupabasePortfolioRepository();

    fila(ok(linha()));
    const foto = await repo.criar({ professionalId: "p1", imageUrl: "http://img", caption: "Corte", serviceId: "s1", featured: true, clientConsent: true });
    expect(foto).toMatchObject({ id: "f1" });
    expect(payloadDe("insert")).toMatchObject({ client_consent: true, featured: true });

    fila(falha("x"));
    await expect(repo.criar({ professionalId: "p1", imageUrl: "u", caption: null, serviceId: null, featured: false, clientConsent: false })).rejects.toThrow(
      "Erro ao publicar foto: x"
    );
  });

  it("remove a foto e propaga o erro", async () => {
    const repo = new SupabasePortfolioRepository();

    await repo.remover("f1");
    expect(chamada("delete")?.metodo).toBe("delete");

    mockEstado.fila = [falha("x")];
    await expect(repo.remover("f1")).rejects.toThrow("Erro ao remover foto: x");
  });
});

describe("SupabaseProfissionalRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "p1",
    user_id: "u1",
    barbershop_id: "b1",
    specialty: "Degradê",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    deleted_at: null,
    ...extra,
  });
  const linhaPublica = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "p1",
    barbershop_id: "b1",
    specialty: "Degradê",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    users: { name: "João", email: "j@b.com", phone: "119", avatar_url: "http://u" },
    ...extra,
  });

  it("cria o profissional", async () => {
    fila(ok(linha({ avatar_url: "http://p" })));
    const p = await new SupabaseProfissionalRepository().criar({ userId: "u1", barbershopId: "b1", specialty: "Degradê", avatarUrl: "http://p" });
    expect(p).toMatchObject({ id: "p1", userId: "u1", barbershopId: "b1", specialty: "Degradê", avatarUrl: "http://p" });

    fila(ok(linha()));
    await new SupabaseProfissionalRepository().criar({ userId: "u1", barbershopId: "b1", specialty: null });
    expect(payloadDe("insert")).toMatchObject({ avatar_url: null });
  });

  it("lança erro ao criar profissional", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseProfissionalRepository().criar({ userId: "u1", barbershopId: "b1", specialty: null })
    ).rejects.toThrow("Erro ao criar profissional: boom");
  });

  it("lista profissionais (users como objeto e como lista)", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok([linhaPublica(), linhaPublica({ id: "p2", users: [{ name: "Leo", email: "l@b.com", phone: "118", avatar_url: null }] })]));
    const lista = await repo.listarPorBarbershopId("b1");
    expect(lista[0]).toMatchObject({ name: "João", email: "j@b.com", phone: "119", avatarUrl: "http://u" });
    expect(lista[1]).toMatchObject({ name: "Leo", avatarUrl: null });

    fila(ok(null));
    expect(await repo.listarPorBarbershopId("b1")).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorBarbershopId("b1")).rejects.toThrow("Erro ao listar profissionais: x");
  });

  it("mapeia profissional público sem usuário vinculado usando os valores padrão", async () => {
    fila(ok([linhaPublica({ users: null })]));
    const lista = await new SupabaseProfissionalRepository().listarPorBarbershopId("b1");

    expect(lista[0]).toMatchObject({ name: "", email: "", phone: "", avatarUrl: null });
  });

  it("busca o profissional público, devolvendo null quando não encontra", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok(linhaPublica({ avatar_url: "http://p" })));
    expect(await repo.buscarPorId("p1", "b1")).toMatchObject({ id: "p1", avatarUrl: "http://p" });

    fila(ok(null));
    expect(await repo.buscarPorId("p1", "b1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("p1", "b1")).rejects.toThrow("Erro ao buscar profissional por id: x");
  });

  it("busca por userId e trata lista vazia", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok([linha()]));
    expect(await repo.buscarPorUserId("u1")).toMatchObject({ id: "p1" });

    fila(ok([]));
    expect(await repo.buscarPorUserId("u1")).toBeNull();

    fila(ok(null));
    expect(await repo.buscarPorUserId("u1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorUserId("u1")).rejects.toThrow("Erro ao buscar profissional por userId: x");
  });

  it("lista os vínculos por userId", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorUserId("u1")).toHaveLength(1);

    fila(ok(null));
    expect(await repo.listarPorUserId("u1")).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorUserId("u1")).rejects.toThrow("Erro ao listar vínculos do profissional: x");
  });

  it("busca completo por id e global, devolvendo null quando não encontra", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok(linha()));
    expect(await repo.buscarCompletoPorId("p1", "b1")).toMatchObject({ id: "p1" });

    fila(ok(null));
    expect(await repo.buscarCompletoPorId("p1", "b1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarCompletoPorId("p1", "b1")).rejects.toThrow("Erro ao buscar profissional completo por id: x");

    fila(ok(linha()));
    expect(await repo.buscarPorIdGlobal("p1")).toMatchObject({ id: "p1" });

    fila(ok(null));
    expect(await repo.buscarPorIdGlobal("p1")).toBeNull();

    fila(falha("y"));
    await expect(repo.buscarPorIdGlobal("p1")).rejects.toThrow("Erro ao buscar profissional por id: y");
  });

  it("atualiza especialidade e avatar, e propaga o erro", async () => {
    const repo = new SupabaseProfissionalRepository();

    fila(ok(linha({ specialty: "Barba" })));
    await repo.atualizar("p1", { specialty: "Barba", avatarUrl: "http://p" });
    expect(payloadDe("update")).toMatchObject({ specialty: "Barba", avatar_url: "http://p" });

    fila(ok(linha()));
    await repo.atualizar("p1", {});
    expect(payloadDe("update")).toEqual({});

    fila(falha("x"));
    await expect(repo.atualizar("p1", { specialty: "Barba" })).rejects.toThrow("Erro ao atualizar profissional: x");
  });

  it("remove o profissional e propaga o erro", async () => {
    const repo = new SupabaseProfissionalRepository();

    await repo.remover("p1");
    expect(chamada("delete")?.metodo).toBe("delete");

    mockEstado.fila = [falha("x")];
    await expect(repo.remover("p1")).rejects.toThrow("Erro ao remover profissional: x");
  });
});

describe("SupabaseServicoRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "s1",
    barbershop_id: "b1",
    name: "Corte",
    description: "Social",
    duration_minutes: 30,
    price: "50.00",
    image_url: null,
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    ...extra,
  });

  it("cria o serviço convertendo o preço e escolhendo a imagem", async () => {
    fila(ok(linha({ price: "50.50", image_url: "http://img" })));
    const servico = await new SupabaseServicoRepository().criar({
      barbershopId: "b1",
      name: "Corte",
      description: "Social",
      durationMinutes: 30,
      price: 50.5,
    });

    expect(servico).toMatchObject({ id: "s1", price: 50.5, imageUrl: "http://img", avatarUrl: "http://img" });
    expect(payloadDe("insert")).toMatchObject({ price: 50.5, avatar_url: null });
  });

  it("lança erro ao criar serviço", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseServicoRepository().criar({ barbershopId: "b1", name: "Corte", description: null, durationMinutes: 30, price: 50 })
    ).rejects.toThrow("Erro ao criar serviço: boom");
  });

  it("lista por barbearia, tolerando lista vazia, e lança erro", async () => {
    const repo = new SupabaseServicoRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorBarbershopId("b1")).toHaveLength(1);

    fila(ok(null));
    expect(await repo.listarPorBarbershopId("b1")).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorBarbershopId("b1")).rejects.toThrow("Erro ao listar serviços: x");
  });

  it("lista por várias barbearias, atalhando a lista vazia", async () => {
    const repo = new SupabaseServicoRepository();

    mockEstado.chamadas = [];
    expect(await repo.listarPorBarbershopIds([])).toEqual([]);
    expect(mockEstado.chamadas).toEqual([]);

    fila(ok([linha()]));
    expect(await repo.listarPorBarbershopIds(["b1"])).toHaveLength(1);

    fila(ok(null));
    expect(await repo.listarPorBarbershopIds(["b1"])).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarPorBarbershopIds(["b1"])).rejects.toThrow("Erro ao listar serviços: x");
  });

  it("busca por id devolvendo null quando não encontra", async () => {
    const repo = new SupabaseServicoRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("s1", "b1")).toMatchObject({ id: "s1" });

    fila(ok(null));
    expect(await repo.buscarPorId("s1", "b1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("s1", "b1")).rejects.toThrow("Erro ao buscar serviço por id: x");
  });

  it("atualiza o serviço montando o payload apenas com o que veio", async () => {
    const repo = new SupabaseServicoRepository();

    fila(ok(linha({ name: "Novo", price: "80.00" })));
    await repo.atualizar("s1", "b1", { name: "Novo", description: "x", durationMinutes: 45, price: 80, imageUrl: "http://img" });
    expect(payloadDe("update")).toMatchObject({ name: "Novo", description: "x", duration_minutes: 45, price: 80, avatar_url: "http://img" });

    fila(ok(linha()));
    await repo.atualizar("s1", "b1", {});
    expect(payloadDe("update")).toEqual({});

    fila(ok(linha()));
    await repo.atualizar("s1", "b1", { imageUrl: null });
    expect(payloadDe("update")).toMatchObject({ avatar_url: null });

    fila(falha("x"));
    await expect(repo.atualizar("s1", "b1", { name: "Novo" })).rejects.toThrow("Erro ao atualizar serviço: x");
  });
});

describe("SupabaseAgendamentoRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "a1",
    client_id: "c1",
    professional_id: "p1",
    service_id: "s1",
    barbershop_id: "b1",
    date: "2026-02-01",
    start_time: "10:00",
    end_time: "10:30",
    status: "pendente",
    rejection_reason: null,
    proposed_date: null,
    proposed_start_time: null,
    proposed_end_time: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "a1",
    clientId: "c1",
    professionalId: "p1",
    serviceId: "s1",
    barbershopId: "b1",
    date: "2026-02-01",
    startTime: "10:00",
    endTime: "10:30",
    status: "pendente",
    rejectionReason: null,
    proposedDate: null,
    proposedStartTime: null,
    proposedEndTime: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  it("lista agendamentos do profissional, do cliente e da barbearia", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(ok([linha()]));
    expect(await repo.listarPorProfissional("p1")).toEqual([esperado]);

    fila(ok(null));
    expect(await repo.listarPorCliente("c1")).toEqual([]);

    fila(ok([linha()]));
    expect(await repo.listarPorBarbearia("b1")).toHaveLength(1);
  });

  it("trata dados nulos nas listagens e nas verificações de conflito", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(ok(null));
    expect(await repo.listarPorProfissional("p1")).toEqual([]);

    fila(ok(null));
    expect(await repo.listarPorBarbearia("b1")).toEqual([]);

    fila(ok(null), ok(null));
    expect(await repo.listarPorProfissionalEData("p1", "2026-02-01")).toEqual([]);

    fila(ok(null), ok(null));
    expect(await repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).toBe(false);
  });

  it("lança erro ao listar agendamentos", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(falha("a"));
    await expect(repo.listarPorProfissional("p1")).rejects.toThrow("Erro ao listar agendamentos do profissional: a");

    fila(falha("b"));
    await expect(repo.listarPorCliente("c1")).rejects.toThrow("Erro ao listar agendamentos do cliente: b");

    fila(falha("c"));
    await expect(repo.listarPorBarbearia("b1")).rejects.toThrow("Erro ao listar agendamentos da barbearia: c");
  });

  it("lista por profissional e data, somando os horários sugeridos", async () => {
    fila(
      ok([linha()]),
      ok([linha({ id: "a2", status: "aguardando_cliente", proposed_date: "2026-02-01", proposed_start_time: "15:00", proposed_end_time: "15:30" })])
    );
    const lista = await new SupabaseAgendamentoRepository().listarPorProfissionalEData("p1", "2026-02-01");

    expect(lista).toHaveLength(2);
    expect(lista[1]).toMatchObject({ id: "a2", date: "2026-02-01", startTime: "15:00", endTime: "15:30" });
  });

  it("lança erro nas duas consultas de listarPorProfissionalEData", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(falha("a"));
    await expect(repo.listarPorProfissionalEData("p1", "2026-02-01")).rejects.toThrow("Erro ao listar agendamentos do profissional na data: a");

    fila(ok([]), falha("b"));
    await expect(repo.listarPorProfissionalEData("p1", "2026-02-01")).rejects.toThrow("Erro ao listar horários sugeridos: b");
  });

  it("cria o agendamento", async () => {
    fila(ok(linha()));
    const agendamento = await new SupabaseAgendamentoRepository().criar({
      clientId: "c1",
      professionalId: "p1",
      serviceId: "s1",
      barbershopId: "b1",
      date: "2026-02-01",
      startTime: "10:00",
      endTime: "10:30",
      status: "pendente",
    });

    expect(agendamento).toEqual(esperado);
    expect(payloadDe("insert")).toMatchObject({ client_id: "c1", status: "pendente" });
  });

  it("lança erro ao criar agendamento", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseAgendamentoRepository().criar({
        clientId: "c1",
        professionalId: "p1",
        serviceId: "s1",
        barbershopId: "b1",
        date: "2026-02-01",
        startTime: "10:00",
        endTime: "10:30",
        status: "pendente",
      })
    ).rejects.toThrow("Erro ao criar agendamento: boom");
  });

  it("detecta conflito ativo e conflito só em horário sugerido", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(ok([{ id: "a1" }]));
    expect(await repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).toBe(true);

    fila(ok([]), ok([{ id: "a2" }]));
    expect(await repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).toBe(true);

    fila(ok([]), ok([]));
    expect(await repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).toBe(false);
  });

  it("aplica a exclusão de id nas duas consultas de conflito", async () => {
    mockEstado.fila = [ok([]), ok([])];
    await new SupabaseAgendamentoRepository().existeConflito("p1", "2026-02-01", "10:00", "10:30", "a9");

    const neqs = mockEstado.chamadas.filter((c) => c.metodo === "neq");
    expect(neqs).toHaveLength(2);
    expect(neqs[0]?.args).toEqual(["id", "a9"]);
  });

  it("lança erro nas consultas de conflito", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(falha("a"));
    await expect(repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).rejects.toThrow(
      "Erro ao verificar conflito de agendamento: a"
    );

    fila(ok([]), falha("b"));
    await expect(repo.existeConflito("p1", "2026-02-01", "10:00", "10:30")).rejects.toThrow(
      "Erro ao verificar conflito de sugestão: b"
    );
  });

  it("busca por id, devolvendo null quando o Postgrest não acha a linha", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("a1")).toEqual(esperado);

    fila(falha("no rows", "PGRST116"));
    expect(await repo.buscarPorId("a1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("a1")).rejects.toThrow("Erro ao buscar agendamento por ID: x");
  });

  it("atualiza apenas os campos definidos e propaga o erro", async () => {
    const repo = new SupabaseAgendamentoRepository();

    fila(ok(linha({ status: "agendado" })));
    await repo.atualizar("a1", {
      status: "agendado",
      date: "2026-02-02",
      startTime: "11:00",
      endTime: "11:30",
      rejectionReason: "ocupado",
      proposedDate: "2026-02-03",
      proposedStartTime: "12:00",
      proposedEndTime: "12:30",
    });
    expect(payloadDe("update")).toMatchObject({
      status: "agendado",
      date: "2026-02-02",
      start_time: "11:00",
      end_time: "11:30",
      rejection_reason: "ocupado",
      proposed_date: "2026-02-03",
      proposed_start_time: "12:00",
      proposed_end_time: "12:30",
    });

    fila(ok(linha()));
    await repo.atualizar("a1", {});
    expect(payloadDe("update")).toEqual({});

    fila(falha("x"));
    await expect(repo.atualizar("a1", { status: "agendado" })).rejects.toThrow("Erro ao atualizar agendamento: x");
  });
});

describe("SupabasePasswordResetTokenRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "t1",
    user_id: "u1",
    token: "hash",
    expires_at: "2026-02-01T00:00:00Z",
    used: false,
    ...extra,
  });

  it("cria o token de recuperação", async () => {
    fila(ok(linha()));
    const token = await new SupabasePasswordResetTokenRepository().criar({ userId: "u1", token: "hash", expiresAt: "2026-02-01T00:00:00Z" });

    expect(token).toEqual({ id: "t1", userId: "u1", token: "hash", expiresAt: "2026-02-01T00:00:00Z", used: false });
    expect(payloadDe("insert")).toMatchObject({ user_id: "u1", token: "hash" });
  });

  it("lança erro ao criar token", async () => {
    fila(falha("boom"));
    await expect(
      new SupabasePasswordResetTokenRepository().criar({ userId: "u1", token: "h", expiresAt: "2026-02-01T00:00:00Z" })
    ).rejects.toThrow("Erro ao criar token de recuperação: boom");
  });

  it("busca por token devolvendo null quando não encontra", async () => {
    const repo = new SupabasePasswordResetTokenRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorToken("hash")).toMatchObject({ id: "t1" });

    fila(ok(null));
    expect(await repo.buscarPorToken("hash")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorToken("hash")).rejects.toThrow("Erro ao buscar token de recuperação: x");
  });

  it("marca como usado e invalida os tokens ativos, propagando erros", async () => {
    const repo = new SupabasePasswordResetTokenRepository();

    await repo.marcarComoUsado("t1");
    expect(chamada("update")?.args[0]).toEqual({ used: true });

    mockEstado.fila = [falha("x")];
    await expect(repo.marcarComoUsado("t1")).rejects.toThrow("Erro ao marcar token como usado: x");

    mockEstado.fila = [ok(null)];
    mockEstado.chamadas = [];
    await repo.invalidarTokensAtivos("u1");
    expect(mockEstado.chamadas.filter((c) => c.metodo === "eq")).toHaveLength(2);

    mockEstado.fila = [falha("y")];
    await expect(repo.invalidarTokensAtivos("u1")).rejects.toThrow("Erro ao invalidar tokens antigos: y");
  });
});

describe("SupabaseDenunciaBarbeariaRepository", () => {
  const linha = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: "d1",
    barbershop_id: "b1",
    reporter_id: "u1",
    reason: "fraude",
    description: "Endereço falso",
    status: "aberta",
    created_at: "2026-01-01T00:00:00Z",
    ...extra,
  });
  const esperado = {
    id: "d1",
    barbershopId: "b1",
    reporterId: "u1",
    motivo: "fraude",
    descricao: "Endereço falso",
    status: "aberta",
    createdAt: "2026-01-01T00:00:00Z",
  };

  it("cria a denúncia mapeando a linha e envia os campos em snake_case", async () => {
    fila(ok(linha()));
    const denuncia = await new SupabaseDenunciaBarbeariaRepository().criar({
      barbershopId: "b1",
      reporterId: "u1",
      motivo: "fraude",
      descricao: "Endereço falso",
    });

    expect(denuncia).toEqual(esperado);
    expect(chamada("from")?.args[0]).toBe("barbershop_reports");
    expect(Object.keys(payloadDe("insert")).sort()).toEqual(["barbershop_id", "description", "reason", "reporter_id"]);
  });

  it("mapeia reporter_id e description nulos como null", async () => {
    fila(ok(linha({ reporter_id: null, description: null })));
    const denuncia = await new SupabaseDenunciaBarbeariaRepository().criar({
      barbershopId: "b1",
      reporterId: null,
      motivo: "fraude",
      descricao: null,
    });

    expect(denuncia).toMatchObject({ reporterId: null, descricao: null });
  });

  it("lança erro ao registrar denúncia", async () => {
    fila(falha("boom"));
    await expect(
      new SupabaseDenunciaBarbeariaRepository().criar({ barbershopId: "b1", reporterId: "u1", motivo: "fraude", descricao: null })
    ).rejects.toThrow("Erro ao registrar denúncia: boom");
  });

  it("busca por id, devolvendo null quando não encontra", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(ok(linha()));
    expect(await repo.buscarPorId("d1")).toEqual(esperado);

    fila(ok(null));
    expect(await repo.buscarPorId("d1")).toBeNull();

    fila(falha("x"));
    await expect(repo.buscarPorId("d1")).rejects.toThrow("Erro ao buscar denúncia: x");
  });

  it("verifica se o usuário tem denúncia aberta pela contagem", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(okComContagem(null, 2));
    expect(await repo.existeAbertaDoUsuario("b1", "u1")).toBe(true);

    fila(okComContagem(null, 0));
    expect(await repo.existeAbertaDoUsuario("b1", "u1")).toBe(false);

    fila(okComContagem(null, null));
    expect(await repo.existeAbertaDoUsuario("b1", "u1")).toBe(false);
  });

  it("lança erro ao checar denúncias do usuário", async () => {
    fila(falha("x"));
    await expect(new SupabaseDenunciaBarbeariaRepository().existeAbertaDoUsuario("b1", "u1")).rejects.toThrow(
      "Erro ao checar denúncias do usuário: x"
    );
  });

  it("lista as denúncias abertas e devolve vazio quando não há linhas", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(ok([linha(), linha({ id: "d2" })]));
    expect(await repo.listarAbertas()).toHaveLength(2);

    fila(ok(null));
    expect(await repo.listarAbertas()).toEqual([]);

    fila(falha("x"));
    await expect(repo.listarAbertas()).rejects.toThrow("Erro ao listar denúncias: x");
  });

  it("descarta a denúncia marcando o admin e a data, e propaga o erro", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(ok(null));
    await repo.descartar("d1", "adm");
    expect(payloadDe("update")).toMatchObject({
      status: "descartada",
      resolved_by: "adm",
      resolved_at: expect.any(String),
    });

    fila(falha("x"));
    await expect(repo.descartar("d1", "adm")).rejects.toThrow("Erro ao descartar denúncia: x");
  });

  it("resolve as denúncias abertas da barbearia e propaga o erro", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(ok(null));
    await repo.resolverDaBarbearia("b1", "adm");
    expect(payloadDe("update")).toMatchObject({
      status: "resolvida",
      resolved_by: "adm",
      resolved_at: expect.any(String),
    });

    fila(falha("x"));
    await expect(repo.resolverDaBarbearia("b1", "adm")).rejects.toThrow("Erro ao resolver denúncias: x");
  });

  it("registra a sanção na tabela barbershop_sanctions e propaga o erro", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(ok(null));
    await repo.registrarSancao({ barbershopId: "b1", adminId: "adm", acao: "aviso", diretriz: "fraude", mensagem: "Cuidado" });
    expect(chamada("from")?.args[0]).toBe("barbershop_sanctions");
    expect(payloadDe("insert")).toEqual({
      barbershop_id: "b1",
      admin_id: "adm",
      action: "aviso",
      guideline: "fraude",
      message: "Cuidado",
    });

    fila(falha("x"));
    await expect(
      repo.registrarSancao({ barbershopId: "b1", adminId: "adm", acao: "aviso", diretriz: null, mensagem: null })
    ).rejects.toThrow("Erro ao registrar sanção: x");
  });

  it("conta os avisos da barbearia e propaga o erro", async () => {
    const repo = new SupabaseDenunciaBarbeariaRepository();

    fila(okComContagem(null, 5));
    expect(await repo.contarAvisos("b1")).toBe(5);

    fila(okComContagem(null, null));
    expect(await repo.contarAvisos("b1")).toBe(0);

    fila(falha("x"));
    await expect(repo.contarAvisos("b1")).rejects.toThrow("Erro ao contar avisos: x");
  });
});
