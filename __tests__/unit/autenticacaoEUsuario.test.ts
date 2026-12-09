import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import bcrypt from "bcrypt";
import crypto from "crypto";

import type { Usuario } from "@/model/entities/Usuario";
import type { PasswordResetToken } from "@/model/entities/PasswordResetToken";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { IPasswordResetTokenRepository } from "@/model/datasources/IPasswordResetTokenRepository";
import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { GoogleTokenPayload, IVerificadorTokenGoogle } from "@/model/services/IVerificadorTokenGoogle";
import type { IEmailService } from "@/model/services/IEmailService";
import { assinarToken } from "@/infra/utils/jwt";
import type { IJwtPayload } from "@/infra/utils/jwt";

import { AutenticarUsuarioUseCase } from "@/usecase/AutenticarUsuarioUseCase";
import { AutenticarComGoogleUseCase } from "@/usecase/AutenticarComGoogleUseCase";
import { CadastrarUsuarioUseCase } from "@/usecase/CadastrarUsuarioUseCase";
import { AtualizarUsuarioUseCase } from "@/usecase/AtualizarUsuarioUseCase";
import { BuscarUsuarioUseCase } from "@/usecase/BuscarUsuarioUseCase";
import { RedefinirSenhaUseCase } from "@/usecase/RedefinirSenhaUseCase";
import { SolicitarRecuperacaoSenhaUseCase } from "@/usecase/SolicitarRecuperacaoSenhaUseCase";
import { RenovarTokenUseCase } from "@/usecase/RenovarTokenUseCase";
import { EncerrarSessaoUseCase } from "@/usecase/EncerrarSessaoUseCase";
import { ExcluirContaUseCase } from "@/usecase/ExcluirContaUseCase";

// bcrypt e o JWT são dependências externas: passam a fakes determinísticos.
// O JWT real é testado à parte em jwt.test.ts.
jest.mock("bcrypt", () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock("@/infra/utils/jwt", () => ({ assinarToken: jest.fn() }));

const hashFake = bcrypt.hash as unknown as jest.Mock<(senha: string, salt: number) => Promise<string>>;
const compareFake = bcrypt.compare as unknown as jest.Mock<(senha: string, hash: string) => Promise<boolean>>;
const assinarFake = assinarToken as unknown as jest.Mock<(payload: IJwtPayload) => string>;

// --- Fábricas de entidades e de dependências falsas ---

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

const payloadGoogle = (over: Partial<GoogleTokenPayload> = {}): GoogleTokenPayload => ({
  sub: "g1",
  email: "lucas@mail.com",
  emailVerified: true,
  name: "Lucas Silva",
  givenName: "Lucas",
  familyName: "Silva",
  picture: "http://foto",
  ...over,
});

const criarUsuarioRepo = (): jest.Mocked<IUsuarioRepository> =>
  ({
    criar: jest.fn<(dados: Omit<Usuario, "id" | "createdAt" | "updatedAt">) => Promise<Usuario>>(),
    buscarPorId: jest.fn<(id: string) => Promise<Usuario | null>>(),
    buscarPorEmail: jest.fn<(email: string) => Promise<Usuario | null>>(),
    buscarPorGoogleId: jest.fn<(googleId: string) => Promise<Usuario | null>>(),
    atualizar: jest.fn<
      (id: string, dados: Parameters<IUsuarioRepository["atualizar"]>[1]) => Promise<Usuario>
    >(),
    deletar: jest.fn<(id: string) => Promise<void>>(),
  }) as unknown as jest.Mocked<IUsuarioRepository>;

const criarBarbeariaRepo = (): jest.Mocked<IBarbeariaRepository> =>
  ({
    criar: jest.fn(),
    buscarPorOwnerId: jest.fn(),
    existePorOwnerId: jest.fn<(ownerId: string) => Promise<boolean>>(),
    listar: jest.fn(),
    buscarPorId: jest.fn(),
    atualizar: jest.fn(),
  }) as unknown as jest.Mocked<IBarbeariaRepository>;

const criarProfissionalRepo = (): jest.Mocked<IProfissionalRepository> =>
  ({
    criar: jest.fn(),
    listarPorBarbershopId: jest.fn(),
    buscarPorId: jest.fn(),
    buscarPorUserId: jest.fn<(userId: string) => Promise<null>>(),
    listarPorUserId: jest.fn(),
    buscarCompletoPorId: jest.fn(),
    buscarPorIdGlobal: jest.fn(),
    atualizar: jest.fn(),
    remover: jest.fn(),
  }) as unknown as jest.Mocked<IProfissionalRepository>;

const criarTokenRepo = (): jest.Mocked<IPasswordResetTokenRepository> =>
  ({
    criar: jest.fn<(dados: { userId: string; token: string; expiresAt: string }) => Promise<PasswordResetToken>>(),
    buscarPorToken: jest.fn<(token: string) => Promise<PasswordResetToken | null>>(),
    marcarComoUsado: jest.fn<(id: string) => Promise<void>>(),
    invalidarTokensAtivos: jest.fn<(userId: string) => Promise<void>>(),
  }) as unknown as jest.Mocked<IPasswordResetTokenRepository>;

const criarVerificador = (): jest.Mocked<IVerificadorTokenGoogle> =>
  ({ verificar: jest.fn<(idToken: string) => Promise<GoogleTokenPayload>>() }) as unknown as jest.Mocked<IVerificadorTokenGoogle>;

const criarEmailService = (): jest.Mocked<IEmailService> =>
  ({
    enviarEmailRecuperacaoSenha: jest.fn<(destinatario: string, link: string) => Promise<void>>(),
    enviarDenunciaFoto: jest.fn(),
  }) as unknown as jest.Mocked<IEmailService>;

beforeEach(() => {
  jest.clearAllMocks();
  hashFake.mockResolvedValue("hash-novo");
  compareFake.mockResolvedValue(true);
  assinarFake.mockImplementation((payload: IJwtPayload) => `token.${payload.id}.${payload.roles.join("|")}`);
});

describe("AutenticarUsuarioUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    const profissionais = criarProfissionalRepo();
    return {
      usuarios,
      barbearias,
      profissionais,
      caso: new AutenticarUsuarioUseCase(usuarios, barbearias, profissionais),
    };
  };

  it("autentica e devolve token e usuário público com os papéis do banco", async () => {
    const { usuarios, barbearias, profissionais, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario());
    barbearias.existePorOwnerId.mockResolvedValue(true);
    profissionais.buscarPorUserId.mockResolvedValue(null);

    const resultado = await caso.executar({ email: "lucas@mail.com", password: "segredo" });

    expect(resultado.token).toBe("token.u1.cliente|owner");
    expect(resultado.usuario).toMatchObject({ id: "u1", roles: ["cliente", "owner"] });
    expect(resultado.usuario).not.toHaveProperty("passwordHash");
    expect(assinarFake).toHaveBeenCalledWith({
      id: "u1",
      email: "lucas@mail.com",
      role: "cliente",
      roles: ["cliente", "owner"],
    });
  });

  it("normaliza o e-mail antes de buscar e recusa quando não existe", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(null);

    await expect(caso.executar({ email: "  Lucas@Mail.COM ", password: "segredo" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
    expect(usuarios.buscarPorEmail).toHaveBeenCalledWith("lucas@mail.com");
    expect(compareFake).not.toHaveBeenCalled();
  });

  it("recusa uma conta sem senha sem nunca chamar o bcrypt", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ passwordHash: null }));

    await expect(caso.executar({ email: "lucas@mail.com", password: "segredo" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
    expect(compareFake).not.toHaveBeenCalled();
  });

  it("recusa quando a senha não confere", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario());
    compareFake.mockResolvedValue(false);

    await expect(caso.executar({ email: "lucas@mail.com", password: "errada" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    });
  });
});

describe("AutenticarComGoogleUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const verificador = criarVerificador();
    const barbearias = criarBarbeariaRepo();
    const profissionais = criarProfissionalRepo();
    return {
      usuarios,
      verificador,
      barbearias,
      profissionais,
      caso: new AutenticarComGoogleUseCase(usuarios, verificador, barbearias, profissionais),
    };
  };

  it("recusa quando o token do Google não traz e-mail", async () => {
    const { verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ email: null }));

    await expect(caso.executar({ idToken: "id" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_GOOGLE_TOKEN",
    });
  });

  it("cria uma conta nova como cliente quando o e-mail não existe", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle());
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.buscarPorGoogleId.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ id: "u-novo", email: "lucas@mail.com", googleId: "g1" }));

    const resultado = await caso.executar({ idToken: "id" });

    expect(usuarios.criar).toHaveBeenCalledWith({
      name: "Lucas Silva",
      email: "lucas@mail.com",
      phone: "",
      passwordHash: null,
      role: "cliente",
      avatarUrl: "http://foto",
      googleId: "g1",
      nameEditedAt: null,
      avatarEditedAt: null,
    });
    expect(resultado.usuario).not.toHaveProperty("passwordHash");
    expect(resultado.usuario.roles).toEqual(["cliente"]);
  });

  it("usa o nome informado pelo Google quando não vieram given/family names", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ givenName: null, familyName: null, name: "Lucas G" }));
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.buscarPorGoogleId.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ name: "Lucas G" }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.criar).toHaveBeenCalledWith(expect.objectContaining({ name: "Lucas G" }));
  });

  it("usa a parte local do e-mail quando o Google não manda nome algum", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(
      payloadGoogle({ givenName: null, familyName: null, name: null, picture: null })
    );
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.buscarPorGoogleId.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ name: "lucas" }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.criar).toHaveBeenCalledWith(expect.objectContaining({ name: "lucas", avatarUrl: null }));
  });

  it("associa o googleId a uma conta existente achada pelo e-mail", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(
      payloadGoogle({ givenName: null, familyName: null, name: "Lucas", picture: "http://foto" })
    );
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ googleId: null, name: "Lucas", avatarUrl: "http://foto" }));
    usuarios.atualizar.mockResolvedValue(usuario({ googleId: "g1" }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.buscarPorGoogleId).not.toHaveBeenCalled();
    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { googleId: "g1" });
  });

  it("procura pelo googleId quando nenhuma conta tem o e-mail e não mexe quando nada mudou", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ givenName: null, familyName: null, name: "Lucas", picture: null }));
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.buscarPorGoogleId.mockResolvedValue(usuario({ googleId: "g1", name: "Lucas", avatarUrl: null }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.buscarPorGoogleId).toHaveBeenCalledWith("g1");
    expect(usuarios.atualizar).not.toHaveBeenCalled();
  });

  it("atualiza nome e avatar quando ainda não foram editados manualmente", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ givenName: "Lucas", familyName: "Silva", picture: "http://novo" }));
    usuarios.buscarPorEmail.mockResolvedValue(
      usuario({ googleId: "g1", name: "Antigo", avatarUrl: "http://antigo", nameEditedAt: null, avatarEditedAt: null })
    );
    usuarios.atualizar.mockResolvedValue(usuario({ googleId: "g1", name: "Lucas Silva", avatarUrl: "http://novo" }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { name: "Lucas Silva", avatarUrl: "http://novo" });
  });

  it("não sobrescreve nome nem avatar já editados manualmente", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ givenName: "Lucas", familyName: "Silva", picture: "http://novo" }));
    usuarios.buscarPorEmail.mockResolvedValue(
      usuario({
        googleId: "g1",
        name: "Escolhido",
        avatarUrl: "http://escolhido",
        nameEditedAt: "2026-01-01T00:00:00.000Z",
        avatarEditedAt: "2026-01-01T00:00:00.000Z",
      })
    );

    await caso.executar({ idToken: "id" });

    expect(usuarios.atualizar).not.toHaveBeenCalled();
  });

  it("não atualiza quando o nome recebido é igual ao atual", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(payloadGoogle({ givenName: null, familyName: null, name: "Lucas", picture: null }));
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ googleId: "g1", name: "Lucas", avatarUrl: null }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.atualizar).not.toHaveBeenCalled();
  });

  it("ignora nome vazio e não mexe no nome do usuário existente", async () => {
    const { usuarios, verificador, caso } = montar();
    verificador.verificar.mockResolvedValue(
      payloadGoogle({ email: "@dominio.com", givenName: null, familyName: null, name: null, picture: null })
    );
    usuarios.buscarPorEmail.mockResolvedValue(usuario({ googleId: "g1", name: "Lucas", avatarUrl: null }));

    await caso.executar({ idToken: "id" });

    expect(usuarios.buscarPorEmail).toHaveBeenCalledWith("@dominio.com");
    expect(usuarios.atualizar).not.toHaveBeenCalled();
  });
});

describe("CadastrarUsuarioUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    return { usuarios, caso: new CadastrarUsuarioUseCase(usuarios) };
  };

  it("cadastra um novo cliente com a senha criptografada", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario({ id: "u-novo" }));

    const resultado = await caso.executar({
      name: "Lucas",
      email: "lucas@mail.com",
      phone: "11999999999",
      password: "segredo",
    });

    expect(hashFake).toHaveBeenCalledWith("segredo", 10);
    expect(usuarios.criar).toHaveBeenCalledWith({
      name: "Lucas",
      email: "lucas@mail.com",
      phone: "11999999999",
      passwordHash: "hash-novo",
      role: "cliente",
      avatarUrl: null,
      googleId: null,
      nameEditedAt: null,
      avatarEditedAt: null,
    });
    expect(resultado).toMatchObject({ id: "u-novo", roles: ["cliente"] });
    expect(resultado).not.toHaveProperty("passwordHash");
  });

  it("normaliza o e-mail antes de checar duplicidade", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(null);
    usuarios.criar.mockResolvedValue(usuario());

    await caso.executar({ name: "Novo", email: " Novo@Mail.COM ", phone: "11999999999", password: "segredo" });

    expect(usuarios.buscarPorEmail).toHaveBeenCalledWith("novo@mail.com");
    expect(usuarios.criar).toHaveBeenCalledWith(expect.objectContaining({ email: "novo@mail.com" }));
  });

  it("recusa quando o e-mail já está cadastrado", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario());

    await expect(
      caso.executar({ name: "Lucas", email: "lucas@mail.com", phone: "11999999999", password: "segredo" })
    ).rejects.toMatchObject({ statusCode: 409, code: "EMAIL_ALREADY_EXISTS" });
    expect(hashFake).not.toHaveBeenCalled();
  });
});

describe("AtualizarUsuarioUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    const profissionais = criarProfissionalRepo();
    return {
      usuarios,
      barbearias,
      profissionais,
      caso: new AtualizarUsuarioUseCase(usuarios, barbearias, profissionais),
    };
  };

  it("recusa quando o usuário não existe", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("u1", {})).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });

  it("atualiza o nome e marca a edição manual", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ name: "Lucas" }));
    usuarios.atualizar.mockResolvedValue(usuario({ name: "Lucas Silva" }));

    const resultado = await caso.executar("u1", { name: "Lucas Silva" });

    const [, payload] = usuarios.atualizar.mock.calls[0];
    expect(payload).toMatchObject({ name: "Lucas Silva" });
    expect(typeof payload.nameEditedAt).toBe("string");
    expect(resultado.name).toBe("Lucas Silva");
  });

  it("não marca edição manual quando o nome enviado é igual ao atual", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ name: "Lucas" }));
    usuarios.atualizar.mockResolvedValue(usuario({ name: "Lucas" }));

    await caso.executar("u1", { name: "Lucas" });

    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { name: "Lucas" });
  });

  it("atualiza apenas o telefone quando só ele foi enviado", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario());
    usuarios.atualizar.mockResolvedValue(usuario({ phone: "21988887777" }));

    await caso.executar("u1", { phone: "21988887777" });

    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { phone: "21988887777" });
    expect(compareFake).not.toHaveBeenCalled();
  });

  it("não toca no banco quando não há nada para atualizar", async () => {
    const { usuarios, caso } = montar();
    const existente = usuario();
    usuarios.buscarPorId.mockResolvedValue(existente);

    const resultado = await caso.executar("u1", {});

    expect(usuarios.atualizar).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ id: "u1", name: "Lucas", roles: ["cliente"] });
  });

  it("troca a senha quando a senha atual confere", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ passwordHash: "hash-atual" }));
    compareFake.mockResolvedValue(true);
    usuarios.atualizar.mockResolvedValue(usuario());

    await caso.executar("u1", { currentPassword: "antiga", newPassword: "novaSenha1" });

    expect(compareFake).toHaveBeenCalledWith("antiga", "hash-atual");
    expect(hashFake).toHaveBeenCalledWith("novaSenha1", 10);
    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { passwordHash: "hash-novo" });
  });

  it("recusa quando a senha atual não confere", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ passwordHash: "hash-atual" }));
    compareFake.mockResolvedValue(false);

    await expect(caso.executar("u1", { currentPassword: "errada", newPassword: "novaSenha1" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CURRENT_PASSWORD",
    });
    expect(hashFake).not.toHaveBeenCalled();
  });

  it("recusa troca de senha quando a conta não tem senha cadastrada", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ passwordHash: null }));

    await expect(caso.executar("u1", { currentPassword: "antiga", newPassword: "novaSenha1" })).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CURRENT_PASSWORD",
    });
    expect(compareFake).not.toHaveBeenCalled();
  });

  it("atualiza nome, telefone e senha em uma única operação", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario({ name: "Lucas", phone: "11999999999" }));
    compareFake.mockResolvedValue(true);
    usuarios.atualizar.mockResolvedValue(usuario({ name: "Lucas Silva", phone: "21988887777" }));

    const resultado = await caso.executar("u1", {
      name: "Lucas Silva",
      phone: "21988887777",
      currentPassword: "antiga",
      newPassword: "novaSenha1",
    });

    const [, payload] = usuarios.atualizar.mock.calls[0];
    expect(payload).toMatchObject({ name: "Lucas Silva", phone: "21988887777", passwordHash: "hash-novo" });
    expect(resultado).toMatchObject({ name: "Lucas Silva", phone: "21988887777" });
  });
});

describe("BuscarUsuarioUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    const profissionais = criarProfissionalRepo();
    return { usuarios, barbearias, profissionais, caso: new BuscarUsuarioUseCase(usuarios, barbearias, profissionais) };
  };

  it("devolve o usuário público com os papéis calculados", async () => {
    const { usuarios, barbearias, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario());
    barbearias.existePorOwnerId.mockResolvedValue(true);

    const resultado = await caso.executar("u1");

    expect(resultado).toMatchObject({ id: "u1", roles: ["cliente", "owner"] });
    expect(resultado).not.toHaveProperty("passwordHash");
    expect(resultado).not.toHaveProperty("googleId");
  });

  it("recusa quando o usuário não existe", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("u1")).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });
});

describe("RedefinirSenhaUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const tokens = criarTokenRepo();
    return { usuarios, tokens, caso: new RedefinirSenhaUseCase(usuarios, tokens) };
  };

  const token = (over: Partial<PasswordResetToken> = {}): PasswordResetToken => ({
    id: "t1",
    userId: "u1",
    token: "hash",
    expiresAt: "2999-01-01T00:00:00.000Z",
    used: false,
    ...over,
  });

  it("redefine a senha com um token válido e o marca como usado", async () => {
    const { usuarios, tokens, caso } = montar();
    tokens.buscarPorToken.mockResolvedValue(token());
    usuarios.atualizar.mockResolvedValue(usuario());

    const resultado = await caso.executar({ token: "token-cru", newPassword: "novaSenha1" });

    const esperado = crypto.createHash("sha256").update("token-cru").digest("hex");
    expect(tokens.buscarPorToken).toHaveBeenCalledWith(esperado);
    expect(hashFake).toHaveBeenCalledWith("novaSenha1", 10);
    expect(usuarios.atualizar).toHaveBeenCalledWith("u1", { passwordHash: "hash-novo" });
    expect(tokens.marcarComoUsado).toHaveBeenCalledWith("t1");
    expect(resultado).toEqual({ message: "Senha redefinida com sucesso." });
  });

  it("recusa um token inexistente", async () => {
    const { tokens, caso } = montar();
    tokens.buscarPorToken.mockResolvedValue(null);

    await expect(caso.executar({ token: "x", newPassword: "novaSenha1" })).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_RESET_TOKEN",
    });
  });

  it("recusa um token já usado", async () => {
    const { tokens, caso } = montar();
    tokens.buscarPorToken.mockResolvedValue(token({ used: true }));

    await expect(caso.executar({ token: "x", newPassword: "novaSenha1" })).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_RESET_TOKEN",
    });
  });

  it("recusa um token expirado", async () => {
    const { tokens, caso } = montar();
    tokens.buscarPorToken.mockResolvedValue(token({ expiresAt: "2000-01-01T00:00:00.000Z" }));

    await expect(caso.executar({ token: "x", newPassword: "novaSenha1" })).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_RESET_TOKEN",
    });
  });
});

describe("SolicitarRecuperacaoSenhaUseCase", () => {
  const AGORA = new Date("2026-12-08T12:00:00.000Z");
  const FRONTEND = "https://app.barber";
  const MENSAGEM = "Se este e-mail estiver cadastrado, enviamos um link de recuperação.";

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(AGORA);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const tokens = criarTokenRepo();
    const email = criarEmailService();
    return { usuarios, tokens, email, caso: new SolicitarRecuperacaoSenhaUseCase(usuarios, tokens, email, FRONTEND) };
  };

  it("envia o link e guarda apenas o hash do token quando o e-mail existe", async () => {
    const { usuarios, tokens, email, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario());
    tokens.criar.mockResolvedValue({
      id: "t1",
      userId: "u1",
      token: "hash",
      expiresAt: "",
      used: false,
    });

    const resultado = await caso.executar({ email: "lucas@mail.com" });

    expect(tokens.invalidarTokensAtivos).toHaveBeenCalledWith("u1");
    const enviado = tokens.criar.mock.calls[0][0];
    expect(enviado.userId).toBe("u1");
    expect(enviado.token).toMatch(/^[a-f0-9]{64}$/);
    expect(enviado.expiresAt).toBe(new Date(AGORA.getTime() + 30 * 60 * 1000).toISOString());

    const [destinatario, link] = email.enviarEmailRecuperacaoSenha.mock.calls[0];
    expect(destinatario).toBe("lucas@mail.com");
    const tokenCru = link.replace(`${FRONTEND}/redefinir-senha?token=`, "");
    expect(crypto.createHash("sha256").update(tokenCru).digest("hex")).toBe(enviado.token);
    expect(resultado).toEqual({ message: MENSAGEM });
  });

  it("responde a mesma mensagem sem enviar nada quando o e-mail não existe", async () => {
    const { usuarios, tokens, email, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(null);

    const resultado = await caso.executar({ email: "nao-existe@mail.com" });

    expect(tokens.criar).not.toHaveBeenCalled();
    expect(tokens.invalidarTokensAtivos).not.toHaveBeenCalled();
    expect(email.enviarEmailRecuperacaoSenha).not.toHaveBeenCalled();
    expect(resultado).toEqual({ message: MENSAGEM });
  });

  it("não deixa a falha de e-mail vazar para o cliente", async () => {
    const { usuarios, tokens, email, caso } = montar();
    usuarios.buscarPorEmail.mockResolvedValue(usuario());
    tokens.criar.mockResolvedValue({ id: "t1", userId: "u1", token: "hash", expiresAt: "", used: false });
    email.enviarEmailRecuperacaoSenha.mockRejectedValue(new Error("SMTP fora do ar"));
    const erro = jest.spyOn(console, "error").mockImplementation(() => undefined);

    const resultado = await caso.executar({ email: "lucas@mail.com" });

    expect(erro).toHaveBeenCalled();
    expect(resultado).toEqual({ message: MENSAGEM });
    erro.mockRestore();
  });
});

describe("RenovarTokenUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    const barbearias = criarBarbeariaRepo();
    const profissionais = criarProfissionalRepo();
    return {
      usuarios,
      barbearias,
      profissionais,
      caso: new RenovarTokenUseCase(usuarios, barbearias, profissionais),
    };
  };

  it("reemite o token com os papéis recalculados do banco", async () => {
    const { usuarios, barbearias, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario());
    barbearias.existePorOwnerId.mockResolvedValue(true);

    const resultado = await caso.executar("u1");

    expect(resultado.token).toBe("token.u1.cliente|owner");
    expect(resultado.usuario).toMatchObject({ id: "u1", roles: ["cliente", "owner"] });
    expect(assinarFake).toHaveBeenCalledWith({
      id: "u1",
      email: "lucas@mail.com",
      role: "cliente",
      roles: ["cliente", "owner"],
    });
  });

  it("recusa renovar o token de um usuário inexistente", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("u1")).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });
});

describe("EncerrarSessaoUseCase", () => {
  it("devolve a orientação para o cliente descartar o token", async () => {
    await expect(new EncerrarSessaoUseCase().executar()).resolves.toEqual({
      message: "Sessão encerrada. Descarte o token no cliente.",
    });
  });
});

describe("ExcluirContaUseCase", () => {
  const montar = () => {
    const usuarios = criarUsuarioRepo();
    return { usuarios, caso: new ExcluirContaUseCase(usuarios) };
  };

  it("exclui a conta quando ela existe", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario());
    usuarios.deletar.mockResolvedValue(undefined);

    await expect(caso.execute("u1")).resolves.toBeUndefined();
    expect(usuarios.deletar).toHaveBeenCalledWith("u1");
  });

  it("recusa quando a conta não existe", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(caso.execute("u1")).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });

  it("traduz a falha do repositório em erro 500", async () => {
    const { usuarios, caso } = montar();
    usuarios.buscarPorId.mockResolvedValue(usuario());
    usuarios.deletar.mockRejectedValue(new Error("banco indisponível"));

    await expect(caso.execute("u1")).rejects.toMatchObject({ statusCode: 500, code: "ACCOUNT_DELETE_FAILED" });
  });
});
