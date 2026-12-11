import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import bcrypt from "bcrypt";

import type { Barbearia } from "@/model/entities/Barbearia";
import type { BusinessHours } from "@/model/entities/HorarioFuncionamento";
import type { Profissional, ProfissionalPublico } from "@/model/entities/Profissional";
import type { Servico } from "@/model/entities/Servico";
import type { Usuario } from "@/model/entities/Usuario";
import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IBusinessHoursRepository } from "@/model/datasources/IBusinessHoursRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IServicoRepository } from "@/model/datasources/IServicoRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { IEmailService } from "@/model/services/IEmailService";

import { CriarBarbeariaUseCase } from "@/usecase/CriarBarbeariaUseCase";
import { AtualizarBarbeariaUseCase } from "@/usecase/AtualizarBarbeariaUseCase";
import { BuscarBarbeariaPorIdUseCase } from "@/usecase/BuscarBarbeariaPorIdUseCase";
import { ListarBarbeariasUseCase } from "@/usecase/ListarBarbeariasUseCase";
import { CadastrarProfissionalUseCase } from "@/usecase/CadastrarProfissionalUseCase";
import { AtualizarProfissionalUseCase } from "@/usecase/AtualizarProfissionalUseCase";
import { RemoverProfissionalUseCase } from "@/usecase/RemoverProfissionalUseCase";
import { BuscarProfissionalUseCase } from "@/usecase/BuscarProfissionalUseCase";
import { BuscarMeuProfissionalUseCase } from "@/usecase/BuscarMeuProfissionalUseCase";
import { ListarProfissionaisUseCase } from "@/usecase/ListarProfissionaisUseCase";
import { CadastrarServicoUseCase } from "@/usecase/CadastrarServicoUseCase";
import { AtualizarServicoUseCase } from "@/usecase/AtualizarServicoUseCase";
import { ListarServicosUseCase } from "@/usecase/ListarServicosUseCase";
import { TornarSeProfissionalUseCase } from "@/usecase/TornarSeProfissionalUseCase";

// O bcrypt é dependência externa: vira um fake determinístico.
jest.mock("bcrypt", () => ({ hash: jest.fn(), compare: jest.fn() }));

const hashFake = bcrypt.hash as unknown as jest.Mock<(senha: string, salt: number) => Promise<string>>;

// --- Fábricas de entidades ---

const barbearia = (over: Partial<Barbearia> = {}): Barbearia => ({
  id: "b1",
  name: "Barbearia do Zé",
  address: "Rua 1",
  phone: "0000",
  ownerId: "dono",
  avatarUrl: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const profissional = (over: Partial<Profissional> = {}): Profissional => ({
  id: "p1",
  userId: "u-prof",
  barbershopId: "b1",
  specialty: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const profissionalPublico = (over: Partial<ProfissionalPublico> = {}): ProfissionalPublico => ({
  id: "p1",
  barbershopId: "b1",
  specialty: null,
  avatarUrl: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  name: "Lucas",
  email: "lucas@mail.com",
  phone: "11999999999",
  ...over,
});

const servico = (over: Partial<Servico> = {}): Servico => ({
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes: 30,
  price: 40,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const horario = (over: Partial<BusinessHours> = {}): BusinessHours => ({
  id: "h1",
  barbershopId: "b1",
  dayOfWeek: 2,
  openTime: "09:00",
  closeTime: "18:00",
  ...over,
});

const usuario = (over: Partial<Usuario> = {}): Usuario => ({
  id: "u1",
  name: "Lucas",
  email: "lucas@mail.com",
  phone: "11999999999",
  passwordHash: "hash-atual",
  role: "cliente",
  avatarUrl: null,
  googleId: null,
  nameEditedAt: null,
  avatarEditedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

// --- Fábricas de repositórios falsos ---

const criarBarbeariaRepo = (): jest.Mocked<IBarbeariaRepository> =>
  ({
    criar: jest.fn<(data: Omit<Barbearia, "id" | "createdAt" | "updatedAt">) => Promise<Barbearia>>(),
    buscarPorOwnerId: jest.fn(),
    existePorOwnerId: jest.fn(),
    listar: jest.fn<() => Promise<Barbearia[]>>(),
    listarPorOwnerId: jest.fn<(ownerId: string) => Promise<Barbearia[]>>(async () => []),
    buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(),
    atualizar: jest.fn<(id: string, dados: Parameters<IBarbeariaRepository["atualizar"]>[1]) => Promise<Barbearia>>(),
  }) as unknown as jest.Mocked<IBarbeariaRepository>;

const criarProfissionalRepo = (): jest.Mocked<IProfissionalRepository> =>
  ({
    criar: jest.fn<(data: Omit<Profissional, "id" | "createdAt">) => Promise<Profissional>>(),
    listarPorBarbershopId: jest.fn<(barbershopId: string) => Promise<ProfissionalPublico[]>>(),
    buscarPorId: jest.fn<(id: string, barbershopId: string) => Promise<ProfissionalPublico | null>>(),
    buscarPorUserId: jest.fn<(userId: string) => Promise<Profissional | null>>(),
    listarPorUserId: jest.fn<(userId: string) => Promise<Profissional[]>>(),
    buscarCompletoPorId: jest.fn<(id: string, barbershopId: string) => Promise<Profissional | null>>(),
    buscarPorIdGlobal: jest.fn(),
    atualizar: jest.fn<(id: string, dados: Parameters<IProfissionalRepository["atualizar"]>[1]) => Promise<Profissional>>(),
    remover: jest.fn<(id: string) => Promise<void>>(),
  }) as unknown as jest.Mocked<IProfissionalRepository>;

const criarServicoRepo = (): jest.Mocked<IServicoRepository> =>
  ({
    criar: jest.fn<(data: Omit<Servico, "id" | "createdAt">) => Promise<Servico>>(),
    listarPorBarbershopId: jest.fn<(barbershopId: string) => Promise<Servico[]>>(),
    listarPorBarbershopIds: jest.fn<(ids: string[]) => Promise<Servico[]>>(),
    buscarPorId: jest.fn<(id: string, barbershopId: string) => Promise<Servico | null>>(),
    atualizar: jest.fn<
      (id: string, barbershopId: string, data: Parameters<IServicoRepository["atualizar"]>[2]) => Promise<Servico>
    >(),
  }) as unknown as jest.Mocked<IServicoRepository>;

const criarBusinessHoursRepo = (): jest.Mocked<IBusinessHoursRepository> =>
  ({
    salvar: jest.fn(),
    listarPorBarbeariaId: jest.fn(),
    listarPorBarbeariaIds: jest.fn<(ids: string[]) => Promise<BusinessHours[]>>(),
    atualizar: jest.fn(),
  }) as unknown as jest.Mocked<IBusinessHoursRepository>;

const criarUsuarioRepo = (): jest.Mocked<IUsuarioRepository> =>
  ({
    criar: jest.fn<(dados: Omit<Usuario, "id" | "createdAt" | "updatedAt">) => Promise<Usuario>>(),
    buscarPorId: jest.fn<(id: string) => Promise<Usuario | null>>(),
    buscarPorEmail: jest.fn<(email: string) => Promise<Usuario | null>>(),
    buscarPorGoogleId: jest.fn(),
    atualizar: jest.fn<(id: string, dados: Parameters<IUsuarioRepository["atualizar"]>[1]) => Promise<Usuario>>(),
    deletar: jest.fn(),
  }) as unknown as jest.Mocked<IUsuarioRepository>;

const criarEmailService = (): jest.Mocked<IEmailService> =>
  ({
    enviarEmailRecuperacaoSenha: jest.fn<(destinatario: string, linkRedefinicao: string) => Promise<void>>(),
    enviarDenunciaFoto: jest.fn(),
    enviarBarbeariaParaAnalise: jest.fn(),
    enviarResultadoModeracao: jest.fn(),
  }) as unknown as jest.Mocked<IEmailService>;

beforeEach(() => {
  jest.clearAllMocks();
  hashFake.mockResolvedValue("hash-novo");
});

describe("CriarBarbeariaUseCase", () => {
  const montar = () => {
    const barbearias = criarBarbeariaRepo();
    const usuarios = criarUsuarioRepo();
    const email = criarEmailService();
    return { barbearias, usuarios, email, caso: new CriarBarbeariaUseCase(barbearias, usuarios, email) };
  };

  it("cria a barbearia e promove o usuário a owner", async () => {
    const { barbearias, usuarios, caso } = montar();
    barbearias.criar.mockResolvedValue(barbearia());
    usuarios.atualizar.mockResolvedValue(usuario({ role: "owner" }));

    const resultado = await caso.executar({
      name: "Barbearia do Zé",
      address: "Rua 1",
      phone: "0000",
      ownerId: "dono",
    });

    expect(barbearias.criar).toHaveBeenCalledWith({
      name: "Barbearia do Zé",
      address: "Rua 1",
      phone: "0000",
      ownerId: "dono",
      avatarUrl: null,
    });
    expect(usuarios.atualizar).toHaveBeenCalledWith("dono", { role: "owner" });
    expect(resultado).toMatchObject({ id: "b1", ownerId: "dono" });
  });

  it("usa o avatar informado quando vier", async () => {
    const { barbearias, usuarios, caso } = montar();
    barbearias.criar.mockResolvedValue(barbearia({ avatarUrl: "http://capa" }));
    usuarios.atualizar.mockResolvedValue(usuario({ role: "owner" }));

    await caso.executar({ name: "B", address: "A", phone: "1", ownerId: "dono", avatarUrl: "http://capa" });

    expect(barbearias.criar).toHaveBeenCalledWith(expect.objectContaining({ avatarUrl: "http://capa" }));
  });
});

describe("AtualizarBarbeariaUseCase", () => {
  const montar = () => {
    const barbearias = criarBarbeariaRepo();
    return { barbearias, caso: new AtualizarBarbeariaUseCase(barbearias) };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1", "dono", { name: "Nova" })).rejects.toMatchObject({
      statusCode: 404,
      code: "BARBERSHOP_NOT_FOUND",
    });
  });

  it("recusa quando quem edita não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar("b1", "outro", { name: "Nova" })).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN",
    });
  });

  it("atualiza apenas os campos enviados", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    barbearias.atualizar.mockResolvedValue(barbearia({ name: "Nova" }));

    await caso.executar("b1", "dono", { name: "Nova", address: "Rua 2", phone: "1111", avatarUrl: "http://x" });

    const [, payload] = barbearias.atualizar.mock.calls[0];
    expect(payload).toMatchObject({ name: "Nova", address: "Rua 2", phone: "1111", avatarUrl: "http://x" });
  });

  it("não toca no banco quando nada foi enviado", async () => {
    const { barbearias, caso } = montar();
    const existente = barbearia({ ownerId: "dono" });
    barbearias.buscarPorId.mockResolvedValue(existente);

    const resultado = await caso.executar("b1", "dono", {});

    expect(barbearias.atualizar).not.toHaveBeenCalled();
    expect(resultado).toBe(existente);
  });
});

describe("BuscarBarbeariaPorIdUseCase", () => {
  const montar = () => {
    const barbearias = criarBarbeariaRepo();
    return { barbearias, caso: new BuscarBarbeariaPorIdUseCase(barbearias) };
  };

  it("devolve a barbearia encontrada", async () => {
    const { barbearias, caso } = montar();
    const existente = barbearia();
    barbearias.buscarPorId.mockResolvedValue(existente);

    await expect(caso.executar("b1")).resolves.toBe(existente);
  });

  it("recusa quando não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1")).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });
});

describe("ListarBarbeariasUseCase", () => {
  const montar = () => {
    const barbearias = criarBarbeariaRepo();
    const servicos = criarServicoRepo();
    const horarios = criarBusinessHoursRepo();
    return { barbearias, servicos, horarios, caso: new ListarBarbeariasUseCase(barbearias, servicos, horarios) };
  };

  it("lista todas as barbearias", async () => {
    const { barbearias, caso } = montar();
    barbearias.listar.mockResolvedValue([barbearia()]);

    await expect(caso.executar()).resolves.toHaveLength(1);
  });

  it("devolve cada barbearia com os seus serviços e horários", async () => {
    const { barbearias, servicos, horarios, caso } = montar();
    barbearias.listar.mockResolvedValue([barbearia({ id: "b1" }), barbearia({ id: "b2" })]);
    servicos.listarPorBarbershopIds.mockResolvedValue([
      servico({ id: "s1", barbershopId: "b1" }),
      servico({ id: "s2", barbershopId: "b2" }),
    ]);
    horarios.listarPorBarbeariaIds.mockResolvedValue([
      horario({ id: "h1", barbershopId: "b1" }),
      horario({ id: "h2", barbershopId: "b2" }),
    ]);

    const resultado = await caso.executarComResumo();

    expect(servicos.listarPorBarbershopIds).toHaveBeenCalledWith(["b1", "b2"]);
    expect(resultado[0].services.map((s) => s.id)).toEqual(["s1"]);
    expect(resultado[1].services.map((s) => s.id)).toEqual(["s2"]);
    expect(resultado[0].hours.map((h) => h.id)).toEqual(["h1"]);
    expect(resultado[1].hours.map((h) => h.id)).toEqual(["h2"]);
  });
});

describe("CadastrarProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, usuarios, barbearias, caso: new CadastrarProfissionalUseCase(profissionais, usuarios, barbearias) };
  };

  const dto = { name: "Lucas", email: "lucas@mail.com", phone: "11999999999", barbershopId: "b1", ownerId: "dono" };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("recusa quando quem cadastra não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("adiciona à equipe alguém que já tem conta no app", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ id: "u-cliente" }));
    profissionais.listarPorUserId.mockResolvedValue([]);
    profissionais.criar.mockResolvedValue(profissional({ id: "p-novo", userId: "u-cliente" }));

    const resultado = await caso.executar({ ...dto, email: " Lucas@Mail.COM " });

    expect(usuarios.buscarPorEmail).toHaveBeenCalledWith("lucas@mail.com");
    expect(hashFake).not.toHaveBeenCalled();
    expect(profissionais.criar).toHaveBeenCalledWith({ userId: "u-cliente", barbershopId: "b1", specialty: null });
    expect(resultado).toMatchObject({ id: "p-novo", usuario: { id: "u-cliente" } });
  });

  it("recusa quando a pessoa já faz parte da equipe", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ id: "u-cliente" }));
    profissionais.listarPorUserId.mockResolvedValue([profissional({ userId: "u-cliente", barbershopId: "b1" })]);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "ALREADY_IN_TEAM" });
  });

  it("exige senha quando a pessoa ainda não tem conta", async () => {
    const { usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorEmail.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 400, code: "PASSWORD_REQUIRED" });
  });

  it("cria a conta e o vínculo quando a pessoa não tem conta e veio senha", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ id: "u-novo", role: "profissional" }));
    profissionais.criar.mockResolvedValue(profissional({ id: "p-novo", userId: "u-novo", specialty: "Corte" }));

    const resultado = await caso.executar({ ...dto, password: "segredo", specialty: "Corte" });

    expect(hashFake).toHaveBeenCalledWith("segredo", 10);
    expect(usuarios.criar).toHaveBeenCalledWith({
      name: "Lucas",
      email: "lucas@mail.com",
      phone: "11999999999",
      passwordHash: "hash-novo",
      role: "profissional",
      avatarUrl: null,
      googleId: null,
      nameEditedAt: null,
      avatarEditedAt: null,
    });
    expect(profissionais.criar).toHaveBeenCalledWith({ userId: "u-novo", barbershopId: "b1", specialty: "Corte" });
    expect(resultado).toMatchObject({ id: "p-novo", specialty: "Corte", usuario: { id: "u-novo" } });
  });

  it("cria a conta sem especialidade quando ela não é informada", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ id: "u-novo", role: "profissional" }));
    profissionais.criar.mockResolvedValue(profissional({ id: "p-novo", userId: "u-novo" }));

    await caso.executar({ ...dto, password: "segredo" });

    expect(profissionais.criar).toHaveBeenCalledWith({ userId: "u-novo", barbershopId: "b1", specialty: null });
  });
});

describe("AtualizarProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, usuarios, barbearias, caso: new AtualizarProfissionalUseCase(profissionais, usuarios, barbearias) };
  };

  const dto = { barbershopId: "b1", professionalId: "p1", ownerId: "dono" };

  it("recusa quando o profissional não existe", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quando quem edita não é o dono", async () => {
    const { profissionais, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("recusa quando a barbearia não é encontrada", async () => {
    const { profissionais, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("atualiza especialidade e dados de conta em uma única operação", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional({ specialty: null }));
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.atualizar.mockResolvedValue(profissional({ specialty: "Corte" }));
    usuarios.atualizar.mockResolvedValue(usuario({ name: "Lucas Silva", phone: "21988887777" }));
    profissionais.buscarCompletoPorId
      .mockResolvedValueOnce(profissional({ specialty: null }))
      .mockResolvedValueOnce(profissional({ specialty: "Corte" }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ name: "Lucas Silva", phone: "21988887777" }));

    const resultado = await caso.executar({ ...dto, specialty: "Corte", name: "Lucas Silva", phone: "21988887777" });

    expect(profissionais.atualizar).toHaveBeenCalledWith("p1", { specialty: "Corte" });
    expect(usuarios.atualizar).toHaveBeenCalledWith("u-prof", { name: "Lucas Silva", phone: "21988887777" });
    expect(resultado).toMatchObject({ id: "p1", specialty: "Corte", usuario: { name: "Lucas Silva" } });
  });

  it("atualiza só o telefone quando apenas ele foi enviado", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.atualizar.mockResolvedValue(usuario({ phone: "21988887777" }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ phone: "21988887777" }));

    await caso.executar({ ...dto, phone: "21988887777" });

    expect(profissionais.atualizar).not.toHaveBeenCalled();
    expect(usuarios.atualizar).toHaveBeenCalledWith("u-prof", { name: undefined, phone: "21988887777" });
  });

  it("não atualiza nada quando nenhum campo foi enviado", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    usuarios.buscarPorId.mockResolvedValue(usuario());

    const resultado = await caso.executar(dto);

    expect(profissionais.atualizar).not.toHaveBeenCalled();
    expect(usuarios.atualizar).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ id: "p1" });
  });
});

describe("RemoverProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, barbearias, caso: new RemoverProfissionalUseCase(profissionais, barbearias) };
  };

  const dto = { barbershopId: "b1", professionalId: "p1", ownerId: "dono" };

  it("recusa quando o profissional não existe", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quando quem remove não é o dono", async () => {
    const { profissionais, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("recusa quando a barbearia não é encontrada", async () => {
    const { profissionais, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("remove o profissional da barbearia", async () => {
    const { profissionais, barbearias, caso } = montar();
    profissionais.buscarCompletoPorId.mockResolvedValue(profissional());
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.remover.mockResolvedValue(undefined);

    await expect(caso.executar(dto)).resolves.toBeUndefined();
    expect(profissionais.remover).toHaveBeenCalledWith("p1");
  });
});

describe("BuscarProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, barbearias, caso: new BuscarProfissionalUseCase(profissionais, barbearias) };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1", "p1")).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("recusa quando o profissional não existe", async () => {
    const { profissionais, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    profissionais.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1", "p1")).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("devolve o profissional encontrado", async () => {
    const { profissionais, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    const publico = profissionalPublico();
    profissionais.buscarPorId.mockResolvedValue(publico);

    await expect(caso.executar("b1", "p1")).resolves.toBe(publico);
  });
});

describe("BuscarMeuProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    return { profissionais, caso: new BuscarMeuProfissionalUseCase(profissionais) };
  };

  it("lista todos os vínculos do usuário", async () => {
    const { profissionais, caso } = montar();
    profissionais.listarPorUserId.mockResolvedValue([
      profissional({ id: "p1", barbershopId: "b1" }),
      profissional({ id: "p2", barbershopId: "b2" }),
    ]);

    const resultado = await caso.listar("u-prof");

    expect(resultado).toEqual([
      { id: "p1", barbershopId: "b1", specialty: null },
      { id: "p2", barbershopId: "b2", specialty: null },
    ]);
  });

  it("devolve o vínculo da barbearia informada", async () => {
    const { profissionais, caso } = montar();
    profissionais.listarPorUserId.mockResolvedValue([
      profissional({ id: "p1", barbershopId: "b1" }),
      profissional({ id: "p2", barbershopId: "b2" }),
    ]);

    await expect(caso.executar("u-prof", "b2")).resolves.toEqual({ id: "p2", barbershopId: "b2", specialty: null });
  });

  it("recusa quando não há vínculo na barbearia informada", async () => {
    const { profissionais, caso } = montar();
    profissionais.listarPorUserId.mockResolvedValue([profissional({ id: "p1", barbershopId: "b1" })]);

    await expect(caso.executar("u-prof", "b9")).rejects.toMatchObject({
      statusCode: 404,
      code: "PROFESSIONAL_NOT_FOUND",
    });
  });

  it("devolve o primeiro vínculo quando não informam a barbearia", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarPorUserId.mockResolvedValue(profissional({ id: "p1", barbershopId: "b1" }));

    await expect(caso.executar("u-prof")).resolves.toEqual({ id: "p1", barbershopId: "b1", specialty: null });
  });

  it("recusa quando o usuário não tem vínculo algum", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarPorUserId.mockResolvedValue(null);

    await expect(caso.executar("u-prof")).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });
});

describe("ListarProfissionaisUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, barbearias, caso: new ListarProfissionaisUseCase(profissionais, barbearias) };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1")).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("lista os profissionais da barbearia", async () => {
    const { profissionais, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    profissionais.listarPorBarbershopId.mockResolvedValue([profissionalPublico()]);

    await expect(caso.executar("b1")).resolves.toHaveLength(1);
  });
});

describe("CadastrarServicoUseCase", () => {
  const montar = () => {
    const servicos = criarServicoRepo();
    const barbearias = criarBarbeariaRepo();
    return { servicos, barbearias, caso: new CadastrarServicoUseCase(servicos, barbearias) };
  };

  const dto = { name: "Corte", durationMinutes: 30, price: 40, barbershopId: "b1", ownerId: "dono" };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("recusa quando quem cadastra não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("cadastra o serviço preenchendo os campos opcionais com nulo", async () => {
    const { servicos, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    servicos.criar.mockResolvedValue(servico());

    await caso.executar(dto);

    expect(servicos.criar).toHaveBeenCalledWith({
      barbershopId: "b1",
      name: "Corte",
      description: null,
      durationMinutes: 30,
      price: 40,
      imageUrl: null,
      avatarUrl: null,
    });
  });

  it("usa a descrição e as imagens quando vierem", async () => {
    const { servicos, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    servicos.criar.mockResolvedValue(servico());

    await caso.executar({ ...dto, description: "Corte social", imageUrl: "http://i", avatarUrl: "http://a" });

    expect(servicos.criar).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Corte social", imageUrl: "http://i", avatarUrl: "http://a" })
    );
  });
});

describe("AtualizarServicoUseCase", () => {
  const montar = () => {
    const servicos = criarServicoRepo();
    const barbearias = criarBarbeariaRepo();
    return { servicos, barbearias, caso: new AtualizarServicoUseCase(servicos, barbearias) };
  };

  const dto = { barbershopId: "b1", serviceId: "s1", ownerId: "dono" };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar({ ...dto, name: "Novo" })).rejects.toMatchObject({
      statusCode: 404,
      code: "BARBERSHOP_NOT_FOUND",
    });
  });

  it("recusa quando quem edita não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro", name: "Novo" })).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN",
    });
  });

  it("recusa quando o serviço não existe", async () => {
    const { servicos, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    servicos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar({ ...dto, name: "Novo" })).rejects.toMatchObject({
      statusCode: 404,
      code: "SERVICE_NOT_FOUND",
    });
  });

  it("atualiza o serviço com os campos enviados", async () => {
    const { servicos, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    servicos.atualizar.mockResolvedValue(servico({ name: "Novo" }));

    await caso.executar({ ...dto, name: "Novo", price: 55, durationMinutes: 45 });

    expect(servicos.atualizar).toHaveBeenCalledWith("s1", "b1", {
      name: "Novo",
      description: undefined,
      durationMinutes: 45,
      price: 55,
      imageUrl: undefined,
      avatarUrl: undefined,
    });
  });
});

describe("ListarServicosUseCase", () => {
  const montar = () => {
    const servicos = criarServicoRepo();
    const barbearias = criarBarbeariaRepo();
    return { servicos, barbearias, caso: new ListarServicosUseCase(servicos, barbearias) };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1")).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("lista os serviços da barbearia", async () => {
    const { servicos, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    servicos.listarPorBarbershopId.mockResolvedValue([servico()]);

    await expect(caso.executar("b1")).resolves.toHaveLength(1);
  });
});

describe("TornarSeProfissionalUseCase", () => {
  const montar = () => {
    const profissionais = criarProfissionalRepo();
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    return { profissionais, usuarios, barbearias, caso: new TornarSeProfissionalUseCase(profissionais, usuarios, barbearias) };
  };

  const dto = { barbershopId: "b1", ownerId: "dono" };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "BARBERSHOP_NOT_FOUND" });
  });

  it("recusa quando quem se cadastra não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar({ ...dto, ownerId: "outro" })).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("recusa quando já atende nessa barbearia", async () => {
    const { profissionais, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.listarPorUserId.mockResolvedValue([profissional({ userId: "dono", barbershopId: "b1" })]);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "ALREADY_PROFESSIONAL" });
  });

  it("recusa quando o usuário não existe", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.listarPorUserId.mockResolvedValue([]);
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });

  it("cria o vínculo do próprio dono com especialidade nula por padrão", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.listarPorUserId.mockResolvedValue([]);
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "dono", role: "owner" }));
    profissionais.criar.mockResolvedValue(profissional({ id: "p-novo", userId: "dono" }));

    const resultado = await caso.executar(dto);

    expect(profissionais.criar).toHaveBeenCalledWith({ userId: "dono", barbershopId: "b1", specialty: null });
    expect(resultado).toMatchObject({ id: "p-novo", usuario: { id: "dono" } });
  });

  it("usa a especialidade informada", async () => {
    const { profissionais, usuarios, barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    profissionais.listarPorUserId.mockResolvedValue([]);
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "dono" }));
    profissionais.criar.mockResolvedValue(profissional({ id: "p-novo", userId: "dono", specialty: "Barba" }));

    await caso.executar({ ...dto, specialty: "Barba" });

    expect(profissionais.criar).toHaveBeenCalledWith({ userId: "dono", barbershopId: "b1", specialty: "Barba" });
  });
});
