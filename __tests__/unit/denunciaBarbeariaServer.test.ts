import { afterEach, describe, expect, it, jest } from "@jest/globals";

import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { DenunciaBarbearia, IDenunciaBarbeariaRepository } from "@/model/datasources/IDenunciaBarbeariaRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { Barbearia } from "@/model/entities/Barbearia";
import type { IEmailService } from "@/model/services/IEmailService";
import { AtualizarBarbeariaUseCase } from "@/usecase/AtualizarBarbeariaUseCase";
import { CriarBarbeariaUseCase } from "@/usecase/CriarBarbeariaUseCase";
import { ReagendarAgendamentoUseCase } from "@/usecase/ReagendarAgendamentoUseCase";
import { SugerirHorarioUseCase } from "@/usecase/SugerirHorarioUseCase";
import {
  AplicarSancaoUseCase,
  DenunciarBarbeariaUseCase,
  DescartarDenunciaUseCase,
  ListarBarbeariasSancionadasUseCase,
  ListarDenunciasUseCase,
} from "@/usecase/DenunciaBarbeariaUseCases";
import { garantirBarbeariaAprovada, podeVerBarbearia } from "@/usecase/ModeracaoBarbeariaUseCases";

const barbearia = (moderationStatus: Barbearia["moderationStatus"]): Barbearia => ({
  id: "b1",
  name: "Barbearia do Zé",
  address: "Rua A, 10",
  phone: "86999990000",
  ownerId: "dono",
  avatarUrl: null,
  moderationStatus,
  reviewedAt: null,
  rejectionReason: null,
  createdAt: "2026-12-07",
  updatedAt: "2026-12-07",
});

const USUARIOS: Record<string, { id: string; name: string; email: string }> = {
  dono: { id: "dono", name: "Zé", email: "ze@mail.com" },
  cliente: { id: "cliente", name: "Ana", email: "ana@mail.com" },
};

const denuncia = (status: DenunciaBarbearia["status"] = "aberta"): DenunciaBarbearia => ({
  id: "d1",
  barbershopId: "b1",
  reporterId: "cliente",
  motivo: "fraude",
  descricao: null,
  status,
  createdAt: "2026-12-10",
});

const montar = (atual: Barbearia | null) => {
  const barbearias = {
    buscarPorId: jest.fn(async () => atual),
    atualizar: jest.fn(async () => atual),
    listarPorStatus: jest.fn(async (s: string) => (atual && atual.moderationStatus === s ? [atual] : [])),
    moderar: jest.fn(async (_id: string, d: { status: Barbearia["moderationStatus"]; rejectionReason: string | null }) => ({
      ...barbearia(d.status),
      rejectionReason: d.rejectionReason,
    })),
    registrarAviso: jest.fn(async () => atual),
  } as unknown as jest.Mocked<IBarbeariaRepository>;
  const denuncias = {
    criar: jest.fn(async () => denuncia()),
    buscarPorId: jest.fn(async () => denuncia()),
    existeAbertaDoUsuario: jest.fn(async () => false),
    listarAbertas: jest.fn(async () => [denuncia()]),
    descartar: jest.fn(async () => undefined),
    resolverDaBarbearia: jest.fn(async () => undefined),
    registrarSancao: jest.fn(async () => undefined),
    contarAvisos: jest.fn(async () => 2),
  } as jest.Mocked<IDenunciaBarbeariaRepository>;
  const usuarios = {
    buscarPorId: jest.fn(async (id: string) => USUARIOS[id] ?? null),
  } as unknown as jest.Mocked<IUsuarioRepository>;
  const email = {
    enviarDenunciaBarbearia: jest.fn(async () => undefined),
    enviarSancao: jest.fn(async () => undefined),
  } as unknown as jest.Mocked<IEmailService>;
  return { barbearias, denuncias, usuarios, email };
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe("DenunciarBarbeariaUseCase", () => {
  const denunciar = (m: ReturnType<typeof montar>) =>
    new DenunciarBarbeariaUseCase(m.barbearias, m.denuncias, m.usuarios, m.email);

  it("grava a denúncia e avisa o suporte com o rótulo do motivo", async () => {
    const m = montar(barbearia("aprovada"));
    await denunciar(m).executar("b1", "cliente", { motivo: "discurso_odio" });
    expect(m.denuncias.criar).toHaveBeenCalledWith({
      barbershopId: "b1",
      reporterId: "cliente",
      motivo: "discurso_odio",
      descricao: null,
    });
    expect(m.email.enviarDenunciaBarbearia).toHaveBeenCalledWith(
      expect.objectContaining({
        nome: "Barbearia do Zé",
        donoEmail: "ze@mail.com",
        denuncianteEmail: "ana@mail.com",
        motivo: "Racismo ou discurso de ódio",
      }),
    );
  });

  it("com o motivo Outro, exige o relato", async () => {
    const m = montar(barbearia("aprovada"));
    await expect(denunciar(m).executar("b1", "cliente", { motivo: "outro", descricao: "  " })).rejects.toMatchObject({
      statusCode: 400,
      code: "REPORT_DESCRIPTION_REQUIRED",
    });
    await denunciar(m).executar("b1", "cliente", { motivo: "outro", descricao: " Cobram sem atender " });
    expect(m.denuncias.criar).toHaveBeenCalledWith(expect.objectContaining({ descricao: "Cobram sem atender" }));
  });

  it("o dono não denuncia a própria barbearia", async () => {
    const m = montar(barbearia("aprovada"));
    await expect(denunciar(m).executar("b1", "dono", { motivo: "fraude" })).rejects.toMatchObject({
      statusCode: 403,
      code: "CANNOT_REPORT_OWN",
    });
    expect(m.denuncias.criar).not.toHaveBeenCalled();
  });

  it("não denuncia barbearia que não está no app nem repete a denúncia aberta", async () => {
    const pendente = montar(barbearia("pendente"));
    await expect(denunciar(pendente).executar("b1", "cliente", { motivo: "fraude" })).rejects.toMatchObject({ statusCode: 404 });

    const m = montar(barbearia("aprovada"));
    m.denuncias.existeAbertaDoUsuario.mockResolvedValueOnce(true);
    await expect(denunciar(m).executar("b1", "cliente", { motivo: "fraude" })).rejects.toMatchObject({
      statusCode: 409,
      code: "ALREADY_REPORTED",
    });
    expect(m.denuncias.criar).not.toHaveBeenCalled();
  });

  it("uma falha no e-mail não desfaz a denúncia", async () => {
    const m = montar(barbearia("aprovada"));
    m.email.enviarDenunciaBarbearia.mockRejectedValueOnce(new Error("smtp fora"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(denunciar(m).executar("b1", "cliente", { motivo: "fraude" })).resolves.toBeUndefined();
    expect(m.denuncias.criar).toHaveBeenCalled();
  });
});

describe("fila de denúncias do admin", () => {
  it("traz a barbearia, o dono, quem denunciou e os avisos anteriores", async () => {
    const m = montar(barbearia("aprovada"));
    const fila = await new ListarDenunciasUseCase(m.barbearias, m.denuncias, m.usuarios).executar();
    expect(fila).toEqual([
      expect.objectContaining({
        id: "d1",
        motivo: "fraude",
        ownerEmail: "ze@mail.com",
        reporterEmail: "ana@mail.com",
        avisosAnteriores: 2,
        barbearia: expect.objectContaining({ id: "b1" }),
      }),
    ]);
  });

  it("descarta só denúncia aberta", async () => {
    const m = montar(barbearia("aprovada"));
    await new DescartarDenunciaUseCase(m.denuncias).executar("d1", "adm");
    expect(m.denuncias.descartar).toHaveBeenCalledWith("d1", "adm");

    m.denuncias.buscarPorId.mockResolvedValueOnce(denuncia("resolvida"));
    await expect(new DescartarDenunciaUseCase(m.denuncias).executar("d1", "adm")).rejects.toMatchObject({
      statusCode: 409,
    });
  });
});

describe("AplicarSancaoUseCase", () => {
  const aplicar = (m: ReturnType<typeof montar>) =>
    new AplicarSancaoUseCase(m.barbearias, m.denuncias, m.usuarios, m.email);

  it("aviso guarda a diretriz e a mensagem sem tirar a barbearia do app", async () => {
    const m = montar(barbearia("aprovada"));
    await aplicar(m).executar("b1", "adm", { acao: "aviso", diretriz: "nome_ofensivo", mensagem: " Troque o nome " });
    expect(m.barbearias.registrarAviso).toHaveBeenCalledWith(
      "b1",
      expect.objectContaining({ diretriz: "nome_ofensivo", mensagem: "Troque o nome" }),
    );
    expect(m.barbearias.moderar).not.toHaveBeenCalled();
    expect(m.denuncias.registrarSancao).toHaveBeenCalledWith({
      barbershopId: "b1",
      adminId: "adm",
      acao: "aviso",
      diretriz: "nome_ofensivo",
      mensagem: "Troque o nome",
    });
    expect(m.denuncias.resolverDaBarbearia).toHaveBeenCalledWith("b1", "adm");
    expect(m.email.enviarSancao).toHaveBeenCalledWith(
      expect.objectContaining({ destinatario: "ze@mail.com", acao: "aviso", diretriz: "Nome ou título ofensivo ou proibido" }),
    );
  });

  it("bloquear tira do app com o motivo que o dono vê", async () => {
    const m = montar(barbearia("aprovada"));
    const r = await aplicar(m).executar("b1", "adm", { acao: "bloqueio", diretriz: "fraude", mensagem: "Endereço falso" });
    expect(m.barbearias.moderar).toHaveBeenCalledWith("b1", {
      status: "bloqueada",
      reviewedBy: "adm",
      rejectionReason: "Barbearia falsa ou fraude. Endereço falso",
    });
    expect(r.moderationStatus).toBe("bloqueada");
  });

  it("banir uma bloqueada e reativar uma banida", async () => {
    const bloqueada = montar(barbearia("bloqueada"));
    await aplicar(bloqueada).executar("b1", "adm", { acao: "banimento", diretriz: "fraude", mensagem: "Reincidente" });
    expect(bloqueada.barbearias.moderar).toHaveBeenCalledWith("b1", expect.objectContaining({ status: "banida" }));

    const banida = montar(barbearia("banida"));
    await aplicar(banida).executar("b1", "adm", { acao: "reativacao" });
    expect(banida.barbearias.moderar).toHaveBeenCalledWith("b1", { status: "aprovada", reviewedBy: "adm", rejectionReason: null });
    // Reativar não resolve denúncias: as que chegarem depois continuam na fila.
    expect(banida.denuncias.resolverDaBarbearia).not.toHaveBeenCalled();
  });

  it("recusa ação que não vale para a situação atual", async () => {
    await expect(
      aplicar(montar(barbearia("aprovada"))).executar("b1", "adm", { acao: "reativacao" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "INVALID_SANCTION" });
    await expect(
      aplicar(montar(barbearia("bloqueada"))).executar("b1", "adm", { acao: "bloqueio", diretriz: "fraude", mensagem: "x" }),
    ).rejects.toMatchObject({ code: "INVALID_SANCTION" });
    await expect(
      aplicar(montar(barbearia("banida"))).executar("b1", "adm", { acao: "aviso", diretriz: "fraude", mensagem: "x" }),
    ).rejects.toMatchObject({ code: "INVALID_SANCTION" });
  });

  it("exige a diretriz e a mensagem, menos na reativação", async () => {
    const m = montar(barbearia("aprovada"));
    await expect(aplicar(m).executar("b1", "adm", { acao: "bloqueio", mensagem: "x" })).rejects.toMatchObject({
      code: "GUIDELINE_REQUIRED",
    });
    await expect(aplicar(m).executar("b1", "adm", { acao: "banimento", diretriz: "fraude", mensagem: " " })).rejects.toMatchObject({
      code: "MESSAGE_REQUIRED",
    });
    expect(m.barbearias.moderar).not.toHaveBeenCalled();
  });

  it("uma falha no e-mail ao dono não desfaz a sanção", async () => {
    const m = montar(barbearia("aprovada"));
    m.email.enviarSancao.mockRejectedValueOnce(new Error("smtp fora"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(
      aplicar(m).executar("b1", "adm", { acao: "bloqueio", diretriz: "fraude", mensagem: "x" }),
    ).resolves.toMatchObject({ moderationStatus: "bloqueada" });
  });
});

describe("bloqueada e banida fora do app", () => {
  it("só o dono e o admin veem; ninguém agenda", async () => {
    for (const status of ["bloqueada", "banida"] as const) {
      expect(podeVerBarbearia(barbearia(status), { id: "cliente", roles: ["cliente"] })).toBe(false);
      expect(podeVerBarbearia(barbearia(status), { id: "dono", roles: ["owner"] })).toBe(true);
      expect(podeVerBarbearia(barbearia(status), { id: "adm", roles: ["admin"] })).toBe(true);
      await expect(garantirBarbeariaAprovada(montar(barbearia(status)).barbearias, "b1")).rejects.toMatchObject({
        statusCode: 409,
      });
    }
  });

  it("a lista do admin junta bloqueadas e banidas com o dono", async () => {
    const m = montar(barbearia("bloqueada"));
    const lista = await new ListarBarbeariasSancionadasUseCase(m.barbearias, m.usuarios).executar();
    expect(m.barbearias.listarPorStatus).toHaveBeenCalledWith("bloqueada");
    expect(m.barbearias.listarPorStatus).toHaveBeenCalledWith("banida");
    expect(lista).toEqual([expect.objectContaining({ id: "b1", ownerEmail: "ze@mail.com" })]);
  });

  it("o dono não edita uma barbearia banida; a bloqueada ele edita sem voltar para análise", async () => {
    const banida = montar(barbearia("banida"));
    await expect(
      new AtualizarBarbeariaUseCase(banida.barbearias).executar("b1", "dono", { name: "Outro nome" }),
    ).rejects.toMatchObject({ statusCode: 403, code: "BARBERSHOP_BANNED" });
    expect(banida.barbearias.atualizar).not.toHaveBeenCalled();

    const bloqueada = montar(barbearia("bloqueada"));
    await new AtualizarBarbeariaUseCase(bloqueada.barbearias).executar("b1", "dono", { name: "Outro nome" });
    expect(bloqueada.barbearias.moderar).not.toHaveBeenCalled();
  });
});

describe("bloqueada não ganha horário novo; dono banido não cadastra outra", () => {
  const agendamento = {
    id: "a1",
    clientId: "cliente",
    professionalId: "p1",
    barbershopId: "b1",
    serviceId: "s1",
    status: "pendente",
  };
  // Quem pede é o dono da barbearia; o resto das dependências nem é usado antes da trava.
  const deps = () => ({
    agendamentos: { buscarPorId: jest.fn(async () => agendamento) },
    profissionais: { buscarPorIdGlobal: jest.fn(async () => ({ id: "p1", userId: "barbeiro" })) },
  });

  it("não reagenda nem sugere outro horário numa barbearia bloqueada", async () => {
    const { barbearias } = montar(barbearia("bloqueada"));
    const d = deps();
    const reagendar = new ReagendarAgendamentoUseCase(
      ...([d.agendamentos, d.profissionais, {}, {}, {}, {}, barbearias] as unknown as ConstructorParameters<
        typeof ReagendarAgendamentoUseCase
      >),
    );
    await expect(reagendar.executar("a1", { date: "2099-01-01", time: "10:00" }, "cliente")).rejects.toMatchObject({
      statusCode: 409,
      code: "BARBERSHOP_NOT_APPROVED",
    });

    const sugerir = new SugerirHorarioUseCase(
      ...([d.agendamentos, d.profissionais, barbearias, {}, {}, {}] as unknown as ConstructorParameters<
        typeof SugerirHorarioUseCase
      >),
    );
    await expect(sugerir.executar("a1", "2099-01-01", "10:00", "dono")).rejects.toMatchObject({
      code: "BARBERSHOP_NOT_APPROVED",
    });
  });

  it("quem teve barbearia banida não cadastra outra", async () => {
    const m = montar(null);
    (m.barbearias as unknown as { listarPorOwnerId: jest.Mock }).listarPorOwnerId = jest.fn(async () => [barbearia("banida")]);
    (m.barbearias as unknown as { criar: jest.Mock }).criar = jest.fn();
    await expect(
      new CriarBarbeariaUseCase(m.barbearias, m.usuarios, m.email).executar({
        name: "Nova",
        address: "Rua B, 20",
        phone: "86999990000",
        ownerId: "dono",
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: "OWNER_BANNED" });
    expect((m.barbearias as unknown as { criar: jest.Mock }).criar).not.toHaveBeenCalled();
  });
});

