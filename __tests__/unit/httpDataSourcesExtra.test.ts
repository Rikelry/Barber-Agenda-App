import { describe, expect, it, jest } from "@jest/globals";

import { paraBarbeariaPublica } from "@/model/entities/Barbearia";
import { DomainError, ValidationError } from "@/model/errors";
import type { IApiService } from "@/model/services/iApiService";
import { HttpAuthDataSource, toSession } from "@/infra/datasources/httpAuthDataSource";
import {
  HttpBarbershopDataSource,
  toBarbershop,
  toProfessional,
  toService,
} from "@/infra/datasources/httpBarbershopDataSource";
import { HttpUserDataSource } from "@/infra/datasources/httpUserDataSource";
import { InMemoryUserDataSource } from "@/infra/datasources/inMemoryUserDataSource";

const criarApi = () => ({
  get: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  post: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  patch: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  delete: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
  upload: jest.fn(async (..._args: unknown[]): Promise<unknown> => undefined),
});

const comoApi = (api: ReturnType<typeof criarApi>) => api as unknown as IApiService;

const usuarioDto = (over: Record<string, unknown> = {}) => ({
  id: "u1",
  name: "Ana",
  email: "ana@exemplo.com",
  phone: "1199",
  createdAt: "2025-03-10T12:00:00.000Z",
  avatarUrl: null,
  ...over,
});

describe("toSession", () => {
  it("usa os papéis informados", () => {
    const sessao = toSession({ token: "t", usuario: usuarioDto({ roles: ["cliente", "dono"] }) } as never);

    expect(sessao.token).toBe("t");
    expect(sessao.roles).toEqual(["cliente", "dono"]);
    expect(sessao.user.memberSince).toBeInstanceOf(Date);
  });

  it("converte um papel único em lista", () => {
    expect(toSession({ token: "t", usuario: usuarioDto({ role: "dono" }) } as never).roles).toEqual(["dono"]);
  });

  it("assume cliente quando o servidor não manda papel", () => {
    expect(toSession({ token: "t", usuario: usuarioDto() } as never).roles).toEqual(["cliente"]);
  });

  it("recusa resposta sem token ou sem usuário", () => {
    expect(() => toSession({ usuario: usuarioDto() } as never)).toThrow(DomainError);
    expect(() => toSession({ token: "t" } as never)).toThrow(DomainError);
  });
});

describe("HttpAuthDataSource", () => {
  it("entra com e-mail e senha", async () => {
    const api = criarApi();
    api.post.mockResolvedValueOnce({ token: "t", usuario: usuarioDto() });

    const sessao = await new HttpAuthDataSource(comoApi(api)).login("ana@exemplo.com", "segredo");

    expect(api.post).toHaveBeenCalledWith("/auth/login", { email: "ana@exemplo.com", password: "segredo" });
    expect(sessao.user.id).toBe("u1");
  });

  it("entra com o Google, cadastra, recupera e reenvia token", async () => {
    const api = criarApi();
    api.post.mockResolvedValue({ token: "t", usuario: usuarioDto() });
    const auth = new HttpAuthDataSource(comoApi(api));

    await auth.loginWithGoogle("id-token");
    await auth.register({ name: "Ana", email: "a@x.com", phone: "1199", password: "segredo" });
    await auth.requestPasswordReset("a@x.com");
    await auth.refreshToken();

    expect(api.post).toHaveBeenNthCalledWith(1, "/auth/google", { idToken: "id-token" });
    expect(api.post).toHaveBeenNthCalledWith(2, "/auth/register", {
      name: "Ana",
      email: "a@x.com",
      phone: "1199",
      password: "segredo",
    });
    expect(api.post).toHaveBeenNthCalledWith(3, "/auth/recover-password", { email: "a@x.com" });
    expect(api.post).toHaveBeenNthCalledWith(4, "/auth/refresh-token");
  });

  it("redefine a senha", async () => {
    const api = criarApi();

    await new HttpAuthDataSource(comoApi(api)).resetPassword("tok", "novaSenha");

    expect(api.patch).toHaveBeenCalledWith("/auth/reset-password", { token: "tok", newPassword: "novaSenha" });
  });
});

describe("HttpUserDataSource", () => {
  it("lê, atualiza e exclui o usuário logado e troca a senha", async () => {
    const api = criarApi();
    api.get.mockResolvedValue({ usuario: usuarioDto() });
    api.patch.mockResolvedValue({ usuario: usuarioDto({ name: "Ana Maria" }) });
    const user = new HttpUserDataSource(comoApi(api));

    const atual = await user.getCurrentUser();
    const editado = await user.updateProfile({ name: "Ana Maria", phone: "1188" });
    await user.changePassword("atual", "nova");
    await user.deleteAccount();

    expect(atual.email).toBe("ana@exemplo.com");
    expect(editado.name).toBe("Ana Maria");
    expect(api.get).toHaveBeenCalledWith("/users/me");
    expect(api.patch).toHaveBeenNthCalledWith(1, "/users/me", { name: "Ana Maria", phone: "1188" });
    expect(api.patch).toHaveBeenNthCalledWith(2, "/users/me", { currentPassword: "atual", newPassword: "nova" });
    expect(api.delete).toHaveBeenCalledWith("/users/me");
  });

  it("recusa resposta sem id", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ usuario: {} });

    await expect(new HttpUserDataSource(comoApi(api)).getCurrentUser()).rejects.toBeInstanceOf(DomainError);
  });
});

describe("InMemoryUserDataSource", () => {
  it("devolve o usuário de exemplo e atualiza o perfil", async () => {
    const user = new InMemoryUserDataSource();

    const atual = await user.getCurrentUser();
    const editado = await user.updateProfile({ name: "Novo Nome", phone: "1100" });

    expect(atual.memberSince).toBeInstanceOf(Date);
    expect(editado).toMatchObject({ name: "Novo Nome", phone: "1100" });
  });

  it("recusa a troca de senha com a senha atual errada", async () => {
    const user = new InMemoryUserDataSource();

    await expect(user.changePassword("errada", "nova")).rejects.toBeInstanceOf(ValidationError);
  });

  it("aceita a troca de senha correta e a exclusão da conta", async () => {
    const user = new InMemoryUserDataSource();

    await expect(user.changePassword("senha1234", "nova")).resolves.toBeUndefined();
    await expect(user.deleteAccount()).resolves.toBeUndefined();
  });
});

describe("conversores de barbearia", () => {
  it("paraBarbeariaPublica devolve a própria barbearia", () => {
    const barbearia = {
      id: "b1",
      name: "Studio",
      address: "Rua A",
      phone: "1199",
      ownerId: "o1",
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    };

    expect(paraBarbeariaPublica(barbearia)).toBe(barbearia);
  });

  it("toBarbershop inclui ownerId só quando existe", () => {
    const comDono = toBarbershop({ id: "b1", name: "S", address: "A", phone: "p", ownerId: "o1" });
    const semDono = toBarbershop({ id: "b2", name: "S", address: "A", phone: "p" });

    expect(comDono.ownerId).toBe("o1");
    expect(comDono.avatarUrl).toBeNull();
    expect(semDono).not.toHaveProperty("ownerId");
  });

  it("toProfessional usa o usuário aninhado ou os campos do próprio objeto", () => {
    const aninhado = toProfessional({
      id: "p1",
      barbershopId: "b1",
      specialty: null,
      usuario: { id: "u1", name: "Ana", email: "a@x.com", phone: "1199", avatarUrl: "https://a.png" },
    });
    const plano = toProfessional({ id: "p2", barbershopId: "b2", specialty: "barba", name: "Beto", email: "b@x.com", phone: "1188" });

    expect(aninhado).toMatchObject({ name: "Ana", email: "a@x.com", avatarUrl: "https://a.png" });
    expect(plano).toMatchObject({ name: "Beto", specialty: "barba", avatarUrl: null });
  });

  it("toService converte preço e cai para avatarUrl quando não há imageUrl", () => {
    const servico = toService({
      id: "s1",
      barbershopId: "b1",
      name: "Corte",
      description: null,
      durationMinutes: 30,
      price: "49.9",
      avatarUrl: "https://avatar.png",
    });

    expect(servico.price).toBe(49.9);
    expect(servico.imageUrl).toBe("https://avatar.png");
  });
});

describe("HttpBarbershopDataSource", () => {
  it("lista barbearias e recusa formato inesperado", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce([{ id: "b1", name: "S", address: "A", phone: "p" }]);
    const shop = new HttpBarbershopDataSource(comoApi(api));

    await expect(shop.listBarbershops()).resolves.toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith("/barbershops");

    api.get.mockResolvedValueOnce({ nao: "lista" });
    await expect(shop.listBarbershops()).rejects.toBeInstanceOf(DomainError);
  });

  it("lista o resumo com serviços e horários", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce([
      {
        id: "b1",
        name: "S",
        address: "A",
        phone: "p",
        services: [{ id: "s1", barbershopId: "b1", name: "Corte", description: null, durationMinutes: 30, price: 40 }],
        hours: [{ dayOfWeek: 1, openTime: "09:00:00", closeTime: "18:00:00" }],
      },
    ]);

    const resumo = await new HttpBarbershopDataSource(comoApi(api)).listBarbershopSummaries();

    expect(api.get).toHaveBeenCalledWith("/barbershops?include=resumo");
    expect(resumo[0]?.services[0]?.name).toBe("Corte");
    expect(resumo[0]?.hours[0]).toEqual({ dayOfWeek: 1, openTime: "09:00", closeTime: "18:00" });
  });

  it("busca barbearia, profissionais, serviços e horários por id", async () => {
    const api = criarApi();
    api.get.mockResolvedValueOnce({ id: "b1", name: "S", address: "A", phone: "p" });
    api.get.mockResolvedValueOnce([{ id: "p1", barbershopId: "b1", specialty: null, name: "Ana", email: "a@x.com", phone: "1199" }]);
    api.get.mockResolvedValueOnce({ id: "p1", barbershopId: "b1", specialty: null, name: "Ana", email: "a@x.com", phone: "1199" });
    api.get.mockResolvedValueOnce([{ id: "s1", barbershopId: "b1", name: "Corte", description: null, durationMinutes: 30, price: 40 }]);
    api.get.mockResolvedValueOnce([{ dayOfWeek: 1, openTime: "09:00:00", closeTime: "18:00:00" }]);
    const shop = new HttpBarbershopDataSource(comoApi(api));

    await shop.getBarbershop("b 1");
    await shop.listProfessionals("b1");
    await shop.getProfessional("b1", "p 1");
    await shop.listServices("b1");
    await shop.listBusinessHours("b1");

    expect(api.get).toHaveBeenNthCalledWith(1, "/barbershops/b%201");
    expect(api.get).toHaveBeenNthCalledWith(2, "/barbershops/b1/professionals");
    expect(api.get).toHaveBeenNthCalledWith(3, "/barbershops/b1/professionals/p%201");
    expect(api.get).toHaveBeenNthCalledWith(4, "/barbershops/b1/services");
    expect(api.get).toHaveBeenNthCalledWith(5, "/barbershops/b1/hours");
  });

  it("cria e atualiza barbearia, horários, profissionais e serviços", async () => {
    const api = criarApi();
    api.post.mockResolvedValue({ id: "b1", name: "S", address: "A", phone: "p" });
    api.patch.mockResolvedValue({ id: "b1", name: "S", address: "A", phone: "p" });
    api.post.mockResolvedValueOnce({ id: "b1", name: "S", address: "A", phone: "p" });
    api.post.mockResolvedValueOnce(undefined);
    api.post.mockResolvedValueOnce({ id: "p1", barbershopId: "b1", specialty: null, name: "Ana", email: "a@x.com", phone: "1199" });
    api.post.mockResolvedValueOnce({ id: "p1", barbershopId: "b1", specialty: "barba", name: "Ana", email: "a@x.com", phone: "1199" });
    api.post.mockResolvedValueOnce({ id: "s1", barbershopId: "b1", name: "Corte", description: null, durationMinutes: 30, price: 40 });
    const shop = new HttpBarbershopDataSource(comoApi(api));

    await shop.createBarbershop({ name: "S", address: "A", phone: "p" });
    await shop.updateBarbershop("b1", { name: "Novo" });
    await shop.saveBusinessHours("b1", { dayOfWeek: 1, openTime: "09:00", closeTime: "18:00" });
    await shop.createProfessional("b1", { name: "Ana", email: "a@x.com", phone: "1199" });
    await shop.joinAsProfessional("b1", "barba");
    await shop.joinAsProfessional("b1");
    await shop.createService("b1", { name: "Corte", durationMinutes: 30, price: 40 });

    expect(api.post).toHaveBeenNthCalledWith(1, "/barbershops", { name: "S", address: "A", phone: "p" });
    expect(api.patch).toHaveBeenNthCalledWith(1, "/barbershops/b1", { name: "Novo" });
    expect(api.post).toHaveBeenNthCalledWith(2, "/barbershops/b1/hours", {
      barbershopId: "b1",
      dayOfWeek: 1,
      openTime: "09:00",
      closeTime: "18:00",
    });
    expect(api.post).toHaveBeenNthCalledWith(4, "/barbershops/b1/professionals/me", { specialty: "barba" });
    expect(api.post).toHaveBeenNthCalledWith(5, "/barbershops/b1/professionals/me", {});
    expect(api.post).toHaveBeenNthCalledWith(6, "/barbershops/b1/services", { name: "Corte", durationMinutes: 30, price: 40 });
  });

  it("atualiza e remove profissional e atualiza serviço", async () => {
    const api = criarApi();
    api.patch.mockResolvedValue({ id: "p1", barbershopId: "b1", specialty: null, name: "Ana", email: "a@x.com", phone: "1199" });
    api.patch.mockResolvedValueOnce({ id: "p1", barbershopId: "b1", specialty: null, name: "Ana", email: "a@x.com", phone: "1199" });
    api.patch.mockResolvedValueOnce({ id: "s1", barbershopId: "b1", name: "Corte", description: null, durationMinutes: 45, price: 50 });
    const shop = new HttpBarbershopDataSource(comoApi(api));

    await shop.updateProfessional("b1", "p1", { name: "Ana" });
    await shop.updateService("b1", "s1", { durationMinutes: 45 });
    await shop.removeProfessional("b1", "p 1");

    expect(api.patch).toHaveBeenNthCalledWith(1, "/barbershops/b1/professionals/p1", { name: "Ana" });
    expect(api.patch).toHaveBeenNthCalledWith(2, "/barbershops/b1/services/s1", { durationMinutes: 45 });
    expect(api.delete).toHaveBeenCalledWith("/barbershops/b1/professionals/p%201");
  });
});
