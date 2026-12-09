import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";

import type { Role } from "@/infra/utils/jwt";

// O JWT_SECRET é lido no carregamento do módulo: precisa existir antes do primeiro require do servidor.
process.env.JWT_SECRET = "segredo-de-teste";

/** jest.fn tipado como assíncrono — sem isso o tipo inferido seria `never`. */
const mockAsync = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();

/** Chamadas do Supabase controláveis, para exercitar os caminhos de erro do StorageService real. */
const mockUpload = mockAsync();
const mockRemove = mockAsync();
const mockGetPublicUrl = jest.fn((_path: string) => ({ data: { publicUrl: "https://cdn.exemplo/foto.jpg" } }));

jest.mock("@/infra/database/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (...args: unknown[]) => mockUpload(...args),
        getPublicUrl: (path: string) => mockGetPublicUrl(path),
        remove: (...args: unknown[]) => mockRemove(...args),
      }),
    },
  },
}));

const { errorHandler } = require("@/infra/http/middlewares/errorHandler") as typeof import("@/infra/http/middlewares/errorHandler");
const { assinarToken } = require("@/infra/utils/jwt") as typeof import("@/infra/utils/jwt");
const { AppError } = require("@/infra/errors/AppError") as typeof import("@/infra/errors/AppError");
const { UsuarioController } = require("@/infra/http/controllers/UsuarioController") as typeof import("@/infra/http/controllers/UsuarioController");
const { routerAuth, routerUsers } = require("@/infra/http/routes/usuario.routes") as typeof import("@/infra/http/routes/usuario.routes");
const { PortfolioController } = require("@/infra/http/controllers/PortfolioController") as typeof import("@/infra/http/controllers/PortfolioController");
const { routerPortfolio } = require("@/infra/http/routes/portfolio.routes") as typeof import("@/infra/http/routes/portfolio.routes");
const { StorageController } = require("@/infra/http/controllers/StorageController") as typeof import("@/infra/http/controllers/StorageController");
const { routerStorage } = require("@/infra/http/routes/storage.routes") as typeof import("@/infra/http/routes/storage.routes");
const { StorageService, UploadValidationError } = require("@/infra/services/StorageService") as typeof import("@/infra/services/StorageService");

/** Cria o controller com dependências falsas (casos de uso / repositórios) sem repetir os tipos. */
const instanciar = <T>(Ctor: new (...args: never[]) => T, deps: unknown[]): T => new Ctor(...(deps as never[]));

const tokenDe = (roles: Role[] = ["cliente"], id = "u1") =>
  assinarToken({ id, email: "a@b.com", role: roles[0]!, roles });

const bearer = (roles?: Role[], id?: string) => `Bearer ${tokenDe(roles, id)}`;

/** App mínimo: corpo JSON, as rotas do cenário e o errorHandler que traduz os erros. */
const appDe = (montar: (app: express.Express) => void) => {
  const app = express();
  app.use(express.json());
  montar(app);
  app.use(errorHandler);
  return app;
};

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("UsuarioController e rotas de usuário", () => {
  const cadastrarUC = { executar: mockAsync() };
  const loginUC = { executar: mockAsync() };
  const buscarUC = { executar: mockAsync() };
  const encerrarUC = { executar: mockAsync() };
  const atualizarUC = { executar: mockAsync() };
  const recuperarUC = { executar: mockAsync() };
  const redefinirUC = { executar: mockAsync() };
  const excluirUC = { execute: mockAsync() };
  const renovarUC = { executar: mockAsync() };
  const googleUC = { executar: mockAsync() };

  const controller = instanciar(UsuarioController, [
    cadastrarUC,
    loginUC,
    buscarUC,
    encerrarUC,
    atualizarUC,
    recuperarUC,
    redefinirUC,
    excluirUC,
    renovarUC,
    googleUC,
  ]);

  const app = appDe((a) => {
    a.use("/auth", routerAuth(controller));
    a.use("/users", routerUsers(controller));
  });

  it("cadastra um usuário e responde 201", async () => {
    cadastrarUC.executar.mockResolvedValue({ id: "u1", name: "Ana" });
    const resposta = await request(app)
      .post("/auth/register")
      .send({ name: "Ana", email: "ana@b.com", phone: "11999999999", password: "12345678" });

    expect(resposta.status).toBe(201);
    expect(cadastrarUC.executar).toHaveBeenCalledWith(expect.objectContaining({ name: "Ana" }));
    expect(resposta.body).toEqual({ usuario: { id: "u1", name: "Ana" } });
  });

  it("recusa o cadastro com corpo inválido", async () => {
    const resposta = await request(app).post("/auth/register").send({ email: "invalido" });

    expect(resposta.status).toBe(400);
    expect(resposta.body.error).toBe("VALIDATION_ERROR");
  });

  it("autentica e responde 200 com o token", async () => {
    loginUC.executar.mockResolvedValue({ token: "jwt" });
    const resposta = await request(app).post("/auth/login").send({ email: "ana@b.com", password: "segredo" });

    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ token: "jwt" });
  });

  it("encaminha o erro do login para o errorHandler", async () => {
    loginUC.executar.mockRejectedValue(new AppError("Credenciais inválidas.", 401, "INVALID_CREDENTIALS"));
    const resposta = await request(app).post("/auth/login").send({ email: "ana@b.com", password: "x" });

    expect(resposta.status).toBe(401);
    expect(resposta.body.error).toBe("INVALID_CREDENTIALS");
  });

  it("autentica com o Google e responde 200", async () => {
    googleUC.executar.mockResolvedValue({ token: "jwt-google" });
    const resposta = await request(app).post("/auth/google").send({ idToken: "id-token" });

    expect(resposta.status).toBe(200);
    expect(googleUC.executar).toHaveBeenCalledWith({ idToken: "id-token" });
  });

  it("encerra a sessão e responde 200", async () => {
    encerrarUC.executar.mockResolvedValue({ mensagem: "ok" });
    const resposta = await request(app).post("/auth/logout").set("Authorization", bearer());

    expect(resposta.status).toBe(200);
  });

  it("renova o token do usuário autenticado", async () => {
    renovarUC.executar.mockResolvedValue({ token: "novo" });
    const resposta = await request(app).post("/auth/refresh-token").set("Authorization", bearer(["owner"], "u7"));

    expect(resposta.status).toBe(200);
    expect(renovarUC.executar).toHaveBeenCalledWith("u7");
  });

  it("solicita recuperação de senha", async () => {
    recuperarUC.executar.mockResolvedValue({ mensagem: "enviado" });
    const resposta = await request(app).post("/auth/recover-password").send({ email: "ana@b.com" });

    expect(resposta.status).toBe(200);
  });

  it("redefine a senha com o token do e-mail", async () => {
    redefinirUC.executar.mockResolvedValue({ mensagem: "ok" });
    const resposta = await request(app)
      .patch("/auth/reset-password")
      .send({ token: "t", newPassword: "12345678" });

    expect(resposta.status).toBe(200);
  });

  it("devolve o perfil do usuário autenticado", async () => {
    buscarUC.executar.mockResolvedValue({ id: "u5", name: "Zeca" });
    const resposta = await request(app).get("/users/me").set("Authorization", bearer(["cliente"], "u5"));

    expect(resposta.status).toBe(200);
    expect(buscarUC.executar).toHaveBeenCalledWith("u5");
  });

  it("atualiza o perfil do usuário autenticado", async () => {
    atualizarUC.executar.mockResolvedValue({ id: "u5", name: "Novo" });
    const resposta = await request(app)
      .patch("/users/me")
      .set("Authorization", bearer(["cliente"], "u5"))
      .send({ name: "Novo" });

    expect(resposta.status).toBe(200);
    expect(atualizarUC.executar).toHaveBeenCalledWith("u5", expect.objectContaining({ name: "Novo" }));
  });

  it("atualiza a senha quando a senha atual é informada", async () => {
    atualizarUC.executar.mockResolvedValue({ id: "u5" });
    const resposta = await request(app)
      .patch("/users/me")
      .set("Authorization", bearer(["cliente"], "u5"))
      .send({ newPassword: "12345678", currentPassword: "senha-atual" });

    expect(resposta.status).toBe(200);
    expect(atualizarUC.executar).toHaveBeenCalled();
  });

  it("recusa definir nova senha sem informar a senha atual", async () => {
    const resposta = await request(app)
      .patch("/users/me")
      .set("Authorization", bearer(["cliente"], "u5"))
      .send({ newPassword: "12345678" });

    expect(resposta.status).toBe(400);
    expect(resposta.body.error).toBe("VALIDATION_ERROR");
  });

  it("encaminha o erro dos demais casos de uso para o errorHandler", async () => {
    const erro = new Error("falha inesperada");
    cadastrarUC.executar.mockRejectedValueOnce(erro);
    googleUC.executar.mockRejectedValueOnce(erro);
    encerrarUC.executar.mockRejectedValueOnce(erro);
    renovarUC.executar.mockRejectedValueOnce(erro);
    buscarUC.executar.mockRejectedValueOnce(erro);
    atualizarUC.executar.mockRejectedValueOnce(erro);
    recuperarUC.executar.mockRejectedValueOnce(erro);
    redefinirUC.executar.mockRejectedValueOnce(erro);
    excluirUC.execute.mockRejectedValueOnce(erro);

    const respostas = await Promise.all([
      request(app).post("/auth/register").send({ name: "Ana", email: "ana@b.com", phone: "11999999999", password: "12345678" }),
      request(app).post("/auth/google").send({ idToken: "t" }),
      request(app).post("/auth/logout").set("Authorization", bearer()),
      request(app).post("/auth/refresh-token").set("Authorization", bearer()),
      request(app).get("/users/me").set("Authorization", bearer()),
      request(app).patch("/users/me").set("Authorization", bearer()).send({ name: "Novo" }),
      request(app).post("/auth/recover-password").send({ email: "ana@b.com" }),
      request(app).patch("/auth/reset-password").send({ token: "t", newPassword: "12345678" }),
      request(app).delete("/users/me").set("Authorization", bearer()),
    ]);

    expect(respostas.every((r) => r.status === 500 && r.body.error === "INTERNAL_ERROR")).toBe(true);
  });

  it("exclui a conta e responde 204", async () => {
    excluirUC.execute.mockResolvedValue(undefined);
    const resposta = await request(app).delete("/users/me").set("Authorization", bearer(["cliente"], "u5"));

    expect(resposta.status).toBe(204);
    expect(excluirUC.execute).toHaveBeenCalledWith("u5");
  });

  it("exige autenticação nas rotas /users", async () => {
    const resposta = await request(app).get("/users/me");

    expect(resposta.status).toBe(401);
    expect(resposta.body.error).toBe("UNAUTHORIZED");
  });
});

describe("PortfolioController e rotas de portfólio", () => {
  const listar = { porProfissional: mockAsync(), porBarbearia: mockAsync(), meu: mockAsync(), destaques: mockAsync() };
  const adicionar = { executar: mockAsync() };
  const remover = { executar: mockAsync() };
  const denunciarFoto = { executar: mockAsync() };

  const controller = instanciar(PortfolioController, [listar, adicionar, remover, denunciarFoto]);
  const app = appDe((a) => a.use("/portfolio", routerPortfolio(controller)));

  it("lista os destaques (inspirações do início)", async () => {
    listar.destaques.mockResolvedValue([{ id: "f1" }]);
    const r = await request(app).get("/portfolio/featured").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ id: "f1" }]);
  });

  it("lista as fotos do próprio profissional", async () => {
    listar.meu.mockResolvedValue([{ id: "f2" }]);
    const r = await request(app).get("/portfolio/me").set("Authorization", bearer(["profissional"], "p1"));

    expect(r.status).toBe(200);
    expect(listar.meu).toHaveBeenCalledWith("p1");
  });

  it("publica uma foto com consentimento e responde 201", async () => {
    adicionar.executar.mockResolvedValue({ id: "f3" });
    const r = await request(app)
      .post("/portfolio/me")
      .set("Authorization", bearer(["profissional"], "p1"))
      .send({ imageUrl: "https://cdn.exemplo/foto.jpg", clientConsent: true });

    expect(r.status).toBe(201);
    expect(adicionar.executar).toHaveBeenCalledWith(expect.objectContaining({ userId: "p1", clientConsent: true }));
  });

  it("recusa publicar sem o consentimento do cliente", async () => {
    const r = await request(app)
      .post("/portfolio/me")
      .set("Authorization", bearer())
      .send({ imageUrl: "https://cdn.exemplo/foto.jpg" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("VALIDATION_ERROR");
  });

  it("lista as fotos de um profissional", async () => {
    listar.porProfissional.mockResolvedValue([]);
    const r = await request(app).get("/portfolio/professionals/p9").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listar.porProfissional).toHaveBeenCalledWith("p9");
  });

  it("lista as fotos da equipe de uma barbearia", async () => {
    listar.porBarbearia.mockResolvedValue([]);
    const r = await request(app).get("/portfolio/barbershops/b9").set("Authorization", bearer());

    expect(r.status).toBe(200);
    expect(listar.porBarbearia).toHaveBeenCalledWith("b9");
  });

  it("denuncia uma foto e responde 204", async () => {
    denunciarFoto.executar.mockResolvedValue(undefined);
    const r = await request(app)
      .post("/portfolio/f1/denuncia")
      .set("Authorization", bearer())
      .send({ motivo: "imprópria" });

    expect(r.status).toBe(204);
    expect(denunciarFoto.executar).toHaveBeenCalledWith("f1", "u1", "imprópria");
  });

  it("remove uma foto própria e responde 204", async () => {
    remover.executar.mockResolvedValue(undefined);
    const r = await request(app).delete("/portfolio/me/f1").set("Authorization", bearer());

    expect(r.status).toBe(204);
    expect(remover.executar).toHaveBeenCalledWith("f1", "u1");
  });

  it("remove uma foto pela rota genérica e responde 204", async () => {
    remover.executar.mockResolvedValue(undefined);
    const r = await request(app).delete("/portfolio/f1").set("Authorization", bearer());

    expect(r.status).toBe(204);
  });

  it("responde 401 sem usuário autenticado em todos os métodos do controller", async () => {
    const direto = appDe((x) => {
      x.get("/featured", (q, s, n) => controller.destaques(q, s, n));
      x.get("/me", (q, s, n) => controller.meu(q, s, n));
      x.post("/me", (q, s, n) => controller.publicar(q, s, n));
      x.delete("/me/:id", (q, s, n) => controller.excluir(q, s, n));
      x.get("/professionals/:professionalId", (q, s, n) => controller.doProfissional(q, s, n));
      x.get("/barbershops/:barbershopId", (q, s, n) => controller.daBarbearia(q, s, n));
      x.post("/:id/denuncia", (q, s, n) => controller.denunciar(q, s, n));
      x.delete("/:id", (q, s, n) => controller.excluir(q, s, n));
    });

    const respostas = await Promise.all([
      request(direto).get("/featured"),
      request(direto).get("/me"),
      request(direto).post("/me").send({}),
      request(direto).delete("/me/f1"),
      request(direto).get("/professionals/p1"),
      request(direto).get("/barbershops/b1"),
      request(direto).post("/f1/denuncia").send({}),
      request(direto).delete("/f1"),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe("StorageController e rota de upload", () => {
  const controller = instanciar(StorageController, []);
  const app = appDe((a) => a.use("/storage", routerStorage()));

  beforeEach(() => {
    mockUpload.mockReset();
    mockUpload.mockResolvedValue({ error: null });
  });

  it("faz o upload de uma imagem e responde 201", async () => {
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.from("conteudo"), { filename: "foto.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ url: "https://cdn.exemplo/foto.jpg", mimetype: "image/jpeg" });
  });

  it("recusa uma pasta inválida", async () => {
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "hack")
      .attach("file", Buffer.from("x"), { filename: "f.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("INVALID_FOLDER");
  });

  it("recusa quando nenhum arquivo é enviado", async () => {
    const r = await request(app).post("/storage/upload").set("Authorization", bearer()).field("folder", "portfolio");

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("NO_FILE");
  });

  it("recusa um tipo de arquivo não permitido", async () => {
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.from("txt"), { filename: "a.txt", contentType: "text/plain" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("INVALID_FILE");
  });

  it("recusa um arquivo vazio", async () => {
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.alloc(0), { filename: "vazio.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("INVALID_FILE");
  });

  it("traduz a falha do Storage em 500", async () => {
    mockUpload.mockResolvedValue({ error: { message: "falha no bucket" } });
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.from("x"), { filename: "f.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(500);
    expect(r.body.error).toBe("UPLOAD_ERROR");
  });

  it("repassa o AppError lançado pelo Storage", async () => {
    mockUpload.mockRejectedValue(new AppError("Serviço fora do ar.", 503, "STORAGE_DOWN"));
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.from("x"), { filename: "f.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(503);
    expect(r.body.error).toBe("STORAGE_DOWN");
  });

  it("recusa o upload sem informar a pasta", async () => {
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .attach("file", Buffer.from("x"), { filename: "f.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe("INVALID_FOLDER");
  });

  it("traduz um erro que não é Error do Storage em 500", async () => {
    mockUpload.mockRejectedValueOnce("falha bruta sem stack");
    const r = await request(app)
      .post("/storage/upload")
      .set("Authorization", bearer())
      .field("folder", "portfolio")
      .attach("file", Buffer.from("x"), { filename: "f.jpg", contentType: "image/jpeg" });

    expect(r.status).toBe(500);
    expect(r.body.error).toBe("UPLOAD_ERROR");
    expect(r.body.message).toBe("Erro inesperado ao enviar arquivo.");
  });

  it("responde 401 sem usuário autenticado", async () => {
    const a = appDe((x) => x.post("/upload", (q, s, n) => controller.upload(q, s, n)));
    const r = await request(a).post("/upload").field("folder", "portfolio");

    expect(r.status).toBe(401);
  });
});

describe("StorageService: validações e remoção no bucket", () => {
  const servico = new StorageService();

  const arquivo = (over: Partial<{ size: number; mimetype: string; originalname: string }> = {}) => ({
    fieldname: "file",
    originalname: over.originalname ?? "foto.jpg",
    encoding: "7bit",
    mimetype: over.mimetype ?? "image/jpeg",
    buffer: Buffer.from("abc"),
    size: over.size ?? 3,
  });

  beforeEach(() => {
    mockUpload.mockReset();
    mockUpload.mockResolvedValue({ error: null });
    mockRemove.mockReset();
    mockRemove.mockResolvedValue({ error: null });
  });

  it("recusa quando nenhum arquivo é informado", async () => {
    await expect(
      servico.uploadImage({ file: undefined as never, folder: "portfolio" }),
    ).rejects.toBeInstanceOf(UploadValidationError);
  });

  it("recusa um arquivo maior que 5MB", async () => {
    await expect(
      servico.uploadImage({ folder: "portfolio", file: arquivo({ size: 6 * 1024 * 1024 }) }),
    ).rejects.toThrow(/muito grande/);
  });

  it("recusa quando o Storage não devolve a URL pública", async () => {
    mockGetPublicUrl.mockReturnValueOnce({ data: { publicUrl: "" } });
    await expect(servico.uploadImage({ folder: "portfolio", file: arquivo() })).rejects.toThrow(/URL pública/);
  });

  it("não remove nada quando o caminho é vazio", async () => {
    await expect(servico.removeObject("")).resolves.toBe(false);
    expect(mockRemove).not.toHaveBeenCalled();
  });

  it("remove um objeto e devolve true; devolve false se o Storage falhar", async () => {
    await expect(servico.removeObject("portfolio/x.jpg")).resolves.toBe(true);

    mockRemove.mockResolvedValueOnce({ error: { message: "falha" } });
    await expect(servico.removeObject("portfolio/y.jpg")).resolves.toBe(false);
  });
});
