import { describe, expect, it, jest } from "@jest/globals";

import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { Barbearia } from "@/model/entities/Barbearia";
import type { IEmailService } from "@/model/services/IEmailService";
import { AtualizarBarbeariaUseCase } from "@/usecase/AtualizarBarbeariaUseCase";
import { BuscarBarbeariaPorIdUseCase } from "@/usecase/BuscarBarbeariaPorIdUseCase";
import { CriarBarbeariaUseCase } from "@/usecase/CriarBarbeariaUseCase";
import {
  garantirBarbeariaAprovada,
  ListarBarbeariasEmAnaliseUseCase,
  ModerarBarbeariaUseCase,
  podeVerBarbearia,
} from "@/usecase/ModeracaoBarbeariaUseCases";

const barbearia = (moderationStatus: Barbearia["moderationStatus"]): Barbearia => ({
  id: "b1",
  name: "Barbearia do Zé",
  address: "Rua A, 10",
  phone: "86999990000",
  ownerId: "dono",
  avatarUrl: null,
  moderationStatus,
  reviewedAt: null,
  rejectionReason: moderationStatus === "rejeitada" ? "Nome impróprio" : null,
  createdAt: "2026-12-07",
  updatedAt: "2026-12-07",
});

const DONO = { id: "dono", name: "Zé", email: "ze@mail.com" };

const montar = (atual: Barbearia | null) => {
  const barbearias = {
    buscarPorId: jest.fn(async () => atual),
    criar: jest.fn(async () => barbearia("pendente")),
    atualizar: jest.fn(async () => atual),
    listarPorStatus: jest.fn(async () => (atual ? [atual] : [])),
    listarPorOwnerId: jest.fn(async () => []),
    moderar: jest.fn(async (_id: string, d: { status: Barbearia["moderationStatus"] }) => barbearia(d.status)),
  } as unknown as jest.Mocked<IBarbeariaRepository>;
  const usuarios = {
    buscarPorId: jest.fn(async () => DONO),
    atualizar: jest.fn(async () => DONO),
  } as unknown as jest.Mocked<IUsuarioRepository>;
  const email = {
    enviarBarbeariaParaAnalise: jest.fn(async () => undefined),
    enviarResultadoModeracao: jest.fn(async () => undefined),
  } as unknown as jest.Mocked<IEmailService>;
  return { barbearias, usuarios, email };
};

describe("quem vê uma barbearia", () => {
  it("aprovada: todo mundo; pendente ou recusada: só o dono e o admin", () => {
    expect(podeVerBarbearia(barbearia("aprovada"), null)).toBe(true);
    for (const status of ["pendente", "rejeitada"] as const) {
      expect(podeVerBarbearia(barbearia(status), { id: "cliente", roles: ["cliente"] })).toBe(false);
      expect(podeVerBarbearia(barbearia(status), null)).toBe(false);
      expect(podeVerBarbearia(barbearia(status), { id: "dono", roles: ["cliente", "owner"] })).toBe(true);
      expect(podeVerBarbearia(barbearia(status), { id: "adm", roles: ["cliente", "admin"] })).toBe(true);
    }
  });

  it("o detalhe de uma barbearia pendente dá 404 para um cliente", async () => {
    const { barbearias } = montar(barbearia("pendente"));
    const buscar = new BuscarBarbeariaPorIdUseCase(barbearias);
    await expect(buscar.executar("b1", { id: "cliente", roles: ["cliente"] })).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(buscar.executar("b1", { id: "dono", roles: ["owner"] })).resolves.toMatchObject({ id: "b1" });
  });
});

describe("agendamento só em barbearia aprovada", () => {
  it("bloqueia pendente e recusada, libera aprovada", async () => {
    for (const status of ["pendente", "rejeitada"] as const) {
      const { barbearias } = montar(barbearia(status));
      await expect(garantirBarbeariaAprovada(barbearias, "b1")).rejects.toMatchObject({
        statusCode: 409,
        code: "BARBERSHOP_NOT_APPROVED",
      });
    }
    const { barbearias } = montar(barbearia("aprovada"));
    await expect(garantirBarbeariaAprovada(barbearias, "b1")).resolves.toBeUndefined();
  });
});

describe("CriarBarbeariaUseCase", () => {
  it("avisa o suporte e promove a owner; falha no e-mail não desfaz o cadastro", async () => {
    const { barbearias, usuarios, email } = montar(null);
    email.enviarBarbeariaParaAnalise.mockRejectedValueOnce(new Error("smtp fora"));
    const erro = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const criada = await new CriarBarbeariaUseCase(barbearias, usuarios, email).executar({
      name: "Barbearia do Zé",
      address: "Rua A, 10",
      phone: "86999990000",
      ownerId: "dono",
    });
    erro.mockRestore();
    expect(criada.moderationStatus).toBe("pendente");
    expect(usuarios.atualizar).toHaveBeenCalledWith("dono", { role: "owner" });
    expect(email.enviarBarbeariaParaAnalise).toHaveBeenCalledWith(
      expect.objectContaining({ barbershopId: "b1", donoEmail: "ze@mail.com" }),
    );
  });
});

describe("ModerarBarbeariaUseCase", () => {
  it("aprova, registra quem aprovou e avisa o dono", async () => {
    const { barbearias, usuarios, email } = montar(barbearia("pendente"));
    const r = await new ModerarBarbeariaUseCase(barbearias, usuarios, email).executar("b1", "adm", { decisao: "aprovar" });
    expect(r.moderationStatus).toBe("aprovada");
    expect(barbearias.moderar).toHaveBeenCalledWith("b1", { status: "aprovada", reviewedBy: "adm", rejectionReason: null });
    expect(email.enviarResultadoModeracao).toHaveBeenCalledWith(
      expect.objectContaining({ destinatario: "ze@mail.com", aprovada: true }),
    );
  });

  it("recusar exige motivo", async () => {
    const { barbearias, usuarios, email } = montar(barbearia("pendente"));
    const moderar = new ModerarBarbeariaUseCase(barbearias, usuarios, email);
    await expect(moderar.executar("b1", "adm", { decisao: "rejeitar", motivo: "  " })).rejects.toMatchObject({
      code: "REJECTION_REASON_REQUIRED",
    });
    await moderar.executar("b1", "adm", { decisao: "rejeitar", motivo: " Foto ofensiva " });
    expect(barbearias.moderar).toHaveBeenCalledWith("b1", {
      status: "rejeitada",
      reviewedBy: "adm",
      rejectionReason: "Foto ofensiva",
    });
  });

  it("não modera de novo uma barbearia já analisada", async () => {
    const { barbearias, usuarios, email } = montar(barbearia("aprovada"));
    await expect(
      new ModerarBarbeariaUseCase(barbearias, usuarios, email).executar("b1", "adm", { decisao: "aprovar" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "ALREADY_REVIEWED" });
    expect(barbearias.moderar).not.toHaveBeenCalled();
  });
});

describe("fila e reenvio", () => {
  it("a fila traz o nome e o e-mail do dono", async () => {
    const { barbearias, usuarios } = montar(barbearia("pendente"));
    const fila = await new ListarBarbeariasEmAnaliseUseCase(barbearias, usuarios).executar();
    expect(barbearias.listarPorStatus).toHaveBeenCalledWith("pendente");
    expect(fila[0]).toMatchObject({ id: "b1", ownerName: "Zé", ownerEmail: "ze@mail.com" });
  });

  it("o dono corrige uma barbearia recusada e ela volta para análise", async () => {
    const { barbearias } = montar(barbearia("rejeitada"));
    const r = await new AtualizarBarbeariaUseCase(barbearias).executar("b1", "dono", { name: "Barbearia Zé" });
    expect(barbearias.moderar).toHaveBeenCalledWith("b1", { status: "pendente", reviewedBy: null, rejectionReason: null });
    expect(r.moderationStatus).toBe("pendente");
  });

  it("editar uma aprovada não mexe na moderação", async () => {
    const { barbearias } = montar(barbearia("aprovada"));
    await new AtualizarBarbeariaUseCase(barbearias).executar("b1", "dono", { name: "Barbearia Zé" });
    expect(barbearias.moderar).not.toHaveBeenCalled();
  });
});
