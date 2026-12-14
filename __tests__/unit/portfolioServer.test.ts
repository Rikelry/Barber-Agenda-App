import { describe, expect, it, jest } from "@jest/globals";

import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IPortfolioRepository } from "@/model/datasources/IPortfolioRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { IServicoRepository } from "@/model/datasources/IServicoRepository";
import type { IEmailService } from "@/model/services/IEmailService";
import {
  AdicionarFotoPortfolioUseCase,
  DenunciarFotoPortfolioUseCase,
  ListarPortfolioUseCase,
  RemoverFotoPortfolioUseCase,
} from "@/usecase/PortfolioServerUseCases";

const PROFISSIONAL = {
  id: "p1",
  userId: "u1",
  barbershopId: "b1",
  specialty: null,
  createdAt: "2026-01-01",
};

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

  it("usa 'desconhecido' quando não acha quem denunciou e normaliza motivo vazio para null", async () => {
    const portfolio = { buscarPorId: jest.fn(async () => FOTO) } as unknown as IPortfolioRepository;
    const usuarios = { buscarPorId: jest.fn(async () => null) } as unknown as IUsuarioRepository;
    const email = { enviarDenunciaFoto: jest.fn(async () => undefined) } as unknown as jest.Mocked<IEmailService>;

    await new DenunciarFotoPortfolioUseCase(portfolio, usuarios, email).executar("f1", "u9", "   ");

    expect(email.enviarDenunciaFoto).toHaveBeenCalledWith(
      expect.objectContaining({ denuncianteEmail: "desconhecido", motivo: null }),
    );
  });

  it("falha com 404 quando a foto não existe", async () => {
    const portfolio = { buscarPorId: jest.fn(async () => null) } as unknown as IPortfolioRepository;
    const usuarios = { buscarPorId: jest.fn() } as unknown as IUsuarioRepository;
    const email = { enviarDenunciaFoto: jest.fn() } as unknown as IEmailService;

    await expect(
      new DenunciarFotoPortfolioUseCase(portfolio, usuarios, email).executar("f1", "u9", null),
    ).rejects.toMatchObject({ statusCode: 404, code: "PHOTO_NOT_FOUND" });
  });
});

describe("ListarPortfolioUseCase", () => {
  const montar = (profissional: typeof PROFISSIONAL | null) => {
    const portfolio = {
      listarPorProfissional: jest.fn(async (_id: string) => [FOTO]),
      listarPorBarbearia: jest.fn(async (_id: string) => [FOTO]),
      listarDestaques: jest.fn(async (_limite: number) => [FOTO]),
    };
    const profissionais = { buscarPorUserId: jest.fn(async () => profissional) } as unknown as IProfissionalRepository;
    return { portfolio, casos: new ListarPortfolioUseCase(portfolio as unknown as IPortfolioRepository, profissionais) };
  };

  it("delega a listagem por profissional, por barbearia e os destaques", async () => {
    const { portfolio, casos } = montar(PROFISSIONAL);

    await casos.porProfissional("p9");
    await casos.porBarbearia("b9");
    await casos.destaques();

    expect(portfolio.listarPorProfissional).toHaveBeenCalledWith("p9");
    expect(portfolio.listarPorBarbearia).toHaveBeenCalledWith("b9");
    expect(portfolio.listarDestaques).toHaveBeenCalledWith(12);
  });

  it("lista o portfólio do profissional logado", async () => {
    const { portfolio, casos } = montar(PROFISSIONAL);

    await casos.meu("u1");

    expect(portfolio.listarPorProfissional).toHaveBeenCalledWith("p1");
  });

  it("recusa quem não é profissional", async () => {
    const { casos } = montar(null);

    await expect(casos.meu("u1")).rejects.toMatchObject({ statusCode: 403, code: "NOT_A_PROFESSIONAL" });
  });
});

describe("AdicionarFotoPortfolioUseCase", () => {
  const montar = (opcoes: { profissional?: unknown; servico?: unknown } = {}) => {
    const portfolio = {
      criar: jest.fn(async () => ({ ...FOTO, id: "f2" })),
    } as unknown as IPortfolioRepository;
    const profissionais = {
      buscarPorUserId: jest.fn(async () => ("profissional" in opcoes ? opcoes.profissional : PROFISSIONAL)),
    } as unknown as IProfissionalRepository;
    const servicos = {
      buscarPorId: jest.fn(async () => ("servico" in opcoes ? opcoes.servico : { id: "s1" })),
    } as unknown as IServicoRepository;
    return { portfolio, casos: new AdicionarFotoPortfolioUseCase(portfolio, profissionais, servicos) };
  };

  const base = {
    userId: "u1",
    imageUrl: "https://img/nova.jpg",
    caption: "  degradê  ",
    serviceId: null,
    featured: false,
    clientConsent: true,
  };

  it("publica a foto do profissional logado normalizando a legenda", async () => {
    const { portfolio, casos } = montar();

    await casos.executar(base);

    expect(portfolio.criar).toHaveBeenCalledWith({
      professionalId: "p1",
      imageUrl: "https://img/nova.jpg",
      caption: "degradê",
      serviceId: null,
      featured: false,
      clientConsent: true,
    });
  });

  it("assume legenda nula e destaque falso quando não informados", async () => {
    const { portfolio, casos } = montar();

    await casos.executar({ ...base, caption: "   ", featured: undefined });

    expect(portfolio.criar).toHaveBeenCalledWith(expect.objectContaining({ caption: null, featured: false }));
  });

  it("valida o serviço quando informado", async () => {
    const { portfolio, casos } = montar({ servico: { id: "s1" } });

    await casos.executar({ ...base, serviceId: "s1" });

    expect(portfolio.criar).toHaveBeenCalledWith(expect.objectContaining({ serviceId: "s1" }));
  });

  it("recusa serviço de outra barbearia", async () => {
    const { casos } = montar({ servico: null });

    await expect(casos.executar({ ...base, serviceId: "s9" })).rejects.toMatchObject({
      statusCode: 404,
      code: "SERVICE_NOT_FOUND",
    });
  });

  it("exige confirmação do cliente (LGPD)", async () => {
    const { casos } = montar();

    await expect(casos.executar({ ...base, clientConsent: false })).rejects.toMatchObject({
      statusCode: 400,
      code: "CONSENT_REQUIRED",
    });
  });

  it("recusa quem não é profissional", async () => {
    const { casos } = montar({ profissional: null });

    await expect(casos.executar(base)).rejects.toMatchObject({ statusCode: 403, code: "NOT_A_PROFESSIONAL" });
  });
});
