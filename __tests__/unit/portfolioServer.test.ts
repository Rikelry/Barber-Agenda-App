import { describe, expect, it, jest } from "@jest/globals";

import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IPortfolioRepository } from "@/model/datasources/IPortfolioRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { IEmailService } from "@/model/services/IEmailService";
import { DenunciarFotoPortfolioUseCase, RemoverFotoPortfolioUseCase } from "@/usecase/PortfolioServerUseCases";

const FOTO = {
  id: "f1",
  professionalId: "p1",
  imageUrl: "https://img/f1.jpg",
  caption: null,
  serviceId: null,
  featured: false,
  createdAt: "2026-12-01",
  serviceName: null,
  professionalName: "Zé",
  barbershopId: "b1",
};

const montar = (vinculosDoUsuario: { id: string }[], donoDaBarbearia: string) => {
  const portfolio = {
    buscarPorId: jest.fn(async () => FOTO),
    remover: jest.fn(async () => undefined),
  } as unknown as jest.Mocked<IPortfolioRepository>;
  const profissionais = {
    listarPorUserId: jest.fn(async () => vinculosDoUsuario),
  } as unknown as IProfissionalRepository;
  const barbearias = {
    buscarPorId: jest.fn(async () => ({ id: "b1", ownerId: donoDaBarbearia })),
  } as unknown as IBarbeariaRepository;
  return { portfolio, remover: new RemoverFotoPortfolioUseCase(portfolio, profissionais, barbearias) };
};

describe("RemoverFotoPortfolioUseCase", () => {
  it("quem publicou remove a própria foto", async () => {
    const { portfolio, remover } = montar([{ id: "p1" }], "dono");
    await remover.executar("f1", "barbeiro");
    expect(portfolio.remover).toHaveBeenCalledWith("f1");
  });

  it("o dono da barbearia remove a foto de alguém da equipe", async () => {
    const { portfolio, remover } = montar([], "dono");
    await remover.executar("f1", "dono");
    expect(portfolio.remover).toHaveBeenCalledWith("f1");
  });

  it("qualquer outra pessoa recebe 403", async () => {
    const { portfolio, remover } = montar([{ id: "outro" }], "dono");
    await expect(remover.executar("f1", "intruso")).rejects.toMatchObject({ statusCode: 403 });
    expect(portfolio.remover).not.toHaveBeenCalled();
  });
});

describe("DenunciarFotoPortfolioUseCase", () => {
  it("manda a denúncia por e-mail ao suporte com a foto, quem publicou, quem denunciou e o motivo", async () => {
    const portfolio = { buscarPorId: jest.fn(async () => FOTO) } as unknown as IPortfolioRepository;
    const usuarios = { buscarPorId: jest.fn(async () => ({ id: "u9", email: "cliente@mail.com" })) } as unknown as IUsuarioRepository;
    const email = {
      enviarEmailRecuperacaoSenha: jest.fn(),
      enviarDenunciaFoto: jest.fn(async () => undefined),
    } as unknown as jest.Mocked<IEmailService>;
    await new DenunciarFotoPortfolioUseCase(portfolio, usuarios, email).executar("f1", "u9", "  foto ofensiva ");
    expect(email.enviarDenunciaFoto).toHaveBeenCalledWith({
      fotoId: "f1",
      imageUrl: "https://img/f1.jpg",
      profissional: "Zé",
      barbershopId: "b1",
      denuncianteId: "u9",
      denuncianteEmail: "cliente@mail.com",
      motivo: "foto ofensiva",
    });
  });
});
