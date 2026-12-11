import { describe, expect, it, jest } from "@jest/globals";

import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import type { IBarbershopDataSource } from "@/model/datasources/iBarbershopDataSource";
import type { Address } from "@/model/entities/address";
import type { Barbershop } from "@/model/entities/barbershop";
import { ValidationError } from "@/model/errors";
import type { IImageStorageService } from "@/model/services/iImageStorageService";
import { OwnerUseCases, formatAddress, parseAddress } from "@/usecase/ownerUseCases";

const COMPLETO: Address = {
  cep: "01311000",
  street: "Av. Paulista",
  number: "1000",
  complement: "Sala 402",
  neighborhood: "Bela Vista",
  city: "São Paulo",
  state: "sp",
};

const barbearia = (id: string, ownerId: string, name: string): Barbershop => ({
  id,
  name,
  address: "Rua A, 1 - Centro",
  phone: "11999990000",
  avatarUrl: null,
  ownerId,
});

const montar = () => {
  const fonte = {
    listBarbershops: jest.fn(async () => [barbearia("b1", "u1", "Matriz"), barbearia("b3", "outro", "Alheia")]),
    // O servidor (?scope=mine) já filtra pelo dono e inclui as em análise (issue #30).
    listMyBarbershops: jest.fn(async () => [
      { ...barbearia("b2", "u1", "Pinheiros"), moderationStatus: "pendente" as const },
      barbearia("b1", "u1", "Matriz"),
    ]),
    listBusinessHours: jest.fn(async (id: string) => (id === "b1" ? [{ dayOfWeek: 1, openTime: "09:00", closeTime: "20:00" }] : [])),
    createBarbershop: jest.fn(async (d: { name: string }) => ({ ...barbearia("nova", "u1", d.name) })),
    updateBarbershop: jest.fn(async (id: string, d: object) => ({ ...barbearia(id, "u1", "x"), ...d })),
    getBarbershop: jest.fn(async () => ({ ...barbearia("b1", "u1", "Matriz"), address: formatAddress(COMPLETO) })),
    saveBusinessHours: jest.fn(async () => undefined),
    createProfessional: jest.fn(async () => ({})),
    joinAsProfessional: jest.fn(async () => ({ id: "p-dono" })),
    createService: jest.fn(async () => ({ id: "s9" })),
    updateService: jest.fn(async () => ({})),
    listProfessionals: jest.fn(async () => [{ id: "p1" }]),
    updateProfessional: jest.fn(async () => ({ id: "p1" })),
    removeProfessional: jest.fn(async () => undefined),
    listServices: jest.fn(async () => [{ id: "s1" }]),
  } as unknown as jest.Mocked<IBarbershopDataSource>;
  const imagens: jest.Mocked<IImageStorageService> = { upload: jest.fn(async () => "https://cdn/logo.png") };
  const sessao = new MemoryAuthSessionService();
  sessao.setSession({
    token: "t",
    roles: ["owner"],
    user: { id: "u1", name: "Dono", email: "d@mail.com", phone: "1", avatarUrl: null, memberSince: new Date() },
  });
  return { fonte, imagens, sessao, casos: new OwnerUseCases(fonte, imagens, sessao) };
};

describe("OwnerUseCases: o dono também atende", () => {
  it("entra na equipe uma vez só e limpa a especialidade", async () => {
    const { fonte, sessao, casos } = montar();
    expect(casos.canJoinAsProfessional()).toBe(true);
    await casos.joinAsProfessional("b1", "  Barba  ");
    expect(fonte.joinAsProfessional).toHaveBeenCalledWith("b1", "Barba");
    await casos.joinAsProfessional("b1");
    expect(fonte.joinAsProfessional).toHaveBeenLastCalledWith("b1", undefined);
    const atual = sessao.getSession()!;
    sessao.setSession({ ...atual, roles: ["owner", "profissional"] });
    expect(casos.canJoinAsProfessional()).toBe(false);
    await expect(casos.joinAsProfessional("b1")).rejects.toThrow("Você já atende em uma barbearia");
  });
});

const campos = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as ValidationError).fields;

describe("endereço", () => {
  it("monta e separa o texto único da API sem perder partes", () => {
    const texto = formatAddress(COMPLETO);
    expect(texto).toBe("Av. Paulista, 1000 - Sala 402 - Bela Vista, São Paulo - SP, CEP 01311-000");
    expect(parseAddress(texto)).toEqual({ ...COMPLETO, cep: "01311-000", state: "SP" });
    const simples = { ...COMPLETO, complement: "", city: "", state: "", cep: "" };
    expect(parseAddress(formatAddress(simples))).toEqual(simples);
  });

  it("endereço em formato desconhecido vai inteiro para a rua", () => {
    expect(parseAddress("Perto da praça").street).toBe("Perto da praça");
  });
});

describe("OwnerUseCases", () => {
  it("lista as barbearias do dono, inclusive em análise, em ordem, com aberta/fechada agora", async () => {
    const { casos } = montar();
    const segunda10h = new Date(2026, 10, 16, 10);
    const lista = await casos.listMyBarbershops("", segunda10h);
    expect(lista.map((b) => [b.barbershop.name, b.openNow])).toEqual([
      ["Matriz", true],
      ["Pinheiros", false],
    ]);
    expect((await casos.listMyBarbershops("pinh", segunda10h)).map((b) => b.barbershop.id)).toEqual(["b2"]);
  });

  it("cria com endereço montado, envia o logo e grava a URL", async () => {
    const { fonte, imagens, casos } = montar();
    expect(await campos(casos.createBarbershop({ name: "B", phone: "1", ...COMPLETO, cep: "123", street: "", number: "", neighborhood: "" }))).toEqual({
      name: "Informe o nome da barbearia.",
      phone: "Informe o telefone com DDD.",
      cep: "O CEP tem 8 números.",
      street: "Informe a rua.",
      number: "Informe o número.",
      neighborhood: "Informe o bairro.",
    });
    // CEP só com letras não passa (issue #46): antes, sem dígitos, a validação deixava passar.
    expect(await campos(casos.createBarbershop({ name: "Barbearia", phone: "(11) 3444-4444", ...COMPLETO, cep: "abcde" }))).toEqual({
      cep: "O CEP tem 8 números.",
    });
    // Nome com mais de 20 caracteres não passa (Barbearia, card do Início e topo da barbearia).
    expect(await campos(casos.createBarbershop({ name: "Barbearia Muito Comprida", phone: "(11) 3444-4444", ...COMPLETO }))).toEqual({
      name: "Use no máximo 20 caracteres.",
    });
    expect(fonte.createBarbershop).not.toHaveBeenCalled();
    const logo = { uri: "file:///logo.jpg", name: "logo.jpg", mimeType: "image/jpeg" };
    await casos.createBarbershop({ name: "Barbearia Estilo", phone: "(11) 3444-4444", ...COMPLETO }, logo);
    expect(fonte.createBarbershop).toHaveBeenCalledWith({
      name: "Barbearia Estilo",
      phone: "1134444444",
      address: "Av. Paulista, 1000 - Sala 402 - Bela Vista, São Paulo - SP, CEP 01311-000",
    });
    expect(imagens.upload).toHaveBeenCalledWith(logo, "barbershops", "nova");
    expect(fonte.updateBarbershop).toHaveBeenCalledWith("nova", { avatarUrl: "https://cdn/logo.png" });
  });

  it("horários: semana de segunda a domingo, valida e envia só os dias abertos", async () => {
    const { fonte, casos } = montar();
    const semana = await casos.getWeekHours("b1");
    expect(semana.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(semana[0]).toEqual({ dayOfWeek: 1, open: true, openTime: "09:00", closeTime: "20:00" });
    expect(semana[6]?.open).toBe(false);

    const errada = semana.map((d) => (d.dayOfWeek === 1 ? { ...d, closeTime: "08:00" } : d));
    expect(await campos(casos.saveWeekHours("b1", errada))).toEqual({ "1": "O fechamento precisa ser depois da abertura." });

    const aberta = semana.map((d) => (d.dayOfWeek === 2 ? { ...d, open: true } : d));
    await casos.saveWeekHours("b1", aberta);
    expect(fonte.saveBusinessHours.mock.calls.map((c) => c[1].dayOfWeek)).toEqual([1, 2]);
  });

  it("profissional novo exige e-mail e senha com 8+ caracteres (ou em branco, para quem já tem conta); serviço valida duração e preço", async () => {
    const { fonte, casos } = montar();
    expect(await campos(casos.addProfessional("b1", { name: "Lu", phone: "11", email: "x", password: "1", specialty: "" }))).toEqual({
      name: "Informe o nome completo.",
      phone: "Informe o celular com DDD.",
      email: "Informe um e-mail válido.",
      password: "A senha precisa de pelo menos 8 caracteres.",
    });
    await casos.addProfessional("b1", { name: "Lucas Silva", phone: "(11) 99999-9999", email: "L@Mail.com", password: "senha1234", specialty: "Barba" });
    expect(fonte.createProfessional).toHaveBeenCalledWith("b1", {
      name: "Lucas Silva",
      phone: "11999999999",
      email: "l@mail.com",
      password: "senha1234",
      specialty: "Barba",
    });
    // Senha em branco: a pessoa já tem conta no app (ex.: um cliente) e entra na equipe com ela.
    await casos.addProfessional("b1", { name: "Ana Cliente", phone: "(11) 98888-7777", email: "ana@mail.com", password: "", specialty: "" });
    expect(fonte.createProfessional).toHaveBeenLastCalledWith("b1", { name: "Ana Cliente", phone: "11988887777", email: "ana@mail.com" });
    expect(await campos(casos.addService("b1", { name: "", description: "", durationMinutes: "2", price: "" }))).toEqual({
      name: "Informe o nome do serviço.",
      durationMinutes: "Duração em minutos, de 5 a 480.",
      price: "Informe o preço.",
    });
    await casos.addService("b1", { name: "Corte", description: "", durationMinutes: "40", price: "50,90" });
    expect(fonte.createService).toHaveBeenCalledWith("b1", { name: "Corte", durationMinutes: 40, price: 50.9 });
    // Máscara de preço com ponto de milhar.
    await casos.addService("b1", { name: "Pacote", description: "", durationMinutes: "120", price: "1.234,50" });
    expect(fonte.createService).toHaveBeenLastCalledWith("b1", { name: "Pacote", durationMinutes: 120, price: 1234.5 });
    await casos.addService("b1", { name: "Barba", description: "", durationMinutes: "30", price: "35" }, { uri: "file:///b.jpg", name: "b.jpg", mimeType: "image/jpeg" });
    expect(fonte.updateService).toHaveBeenLastCalledWith("b1", "s9", { imageUrl: "https://cdn/logo.png" });
  });

  it("abre o formulário da barbearia com o endereço separado", async () => {
    const { casos } = montar();
    const { barbershop, form } = await casos.getBarbershopForm("b1");
    expect(barbershop.name).toBe("Matriz");
    expect(form.name).toBe("Matriz");
    expect(form.street).toBe("Av. Paulista");
    expect(form.number).toBe("1000");
    expect(form.city).toBe("São Paulo");
    expect(form.cep).toBe("01311-000");
  });

  it("atualiza a barbearia com e sem logo", async () => {
    const { fonte, imagens, casos } = montar();
    const form = { name: "Matriz 2", phone: "(11) 3444-4444", ...COMPLETO };

    await casos.updateBarbershop("b1", form, null);
    expect(fonte.updateBarbershop).toHaveBeenLastCalledWith("b1", {
      name: "Matriz 2",
      phone: "1134444444",
      address: "Av. Paulista, 1000 - Sala 402 - Bela Vista, São Paulo - SP, CEP 01311-000",
    });

    const logo = { uri: "file:///logo.jpg", name: "logo.jpg", mimeType: "image/jpeg" };
    await casos.updateBarbershop("b1", form, logo);
    expect(imagens.upload).toHaveBeenLastCalledWith(logo, "barbershops", "b1");
    expect(fonte.updateBarbershop).toHaveBeenLastCalledWith("b1", expect.objectContaining({ avatarUrl: "https://cdn/logo.png" }));
  });

  it("lista e atualiza profissionais, remove um e lista serviços", async () => {
    const { fonte, casos } = montar();
    expect(await casos.listProfessionals("b1")).toEqual([{ id: "p1" }]);

    await casos.updateProfessional("b1", "p1", {
      name: "Lucas Silva",
      phone: "(11) 99999-9999",
      email: "l@mail.com",
      password: "",
      specialty: "Barba",
    });
    expect(fonte.updateProfessional).toHaveBeenCalledWith("b1", "p1", {
      name: "Lucas Silva",
      phone: "11999999999",
      specialty: "Barba",
    });

    await casos.removeProfessional("b1", "p1");
    expect(fonte.removeProfessional).toHaveBeenCalledWith("b1", "p1");
    expect(await casos.listServices("b1")).toEqual([{ id: "s1" }]);
  });

  it("atualiza serviço com e sem foto e recusa especialidade longa demais", async () => {
    const { fonte, imagens, casos } = montar();

    await casos.updateService("b1", "s9", { name: "Corte", description: "  ", durationMinutes: "40", price: "50" });
    expect(fonte.updateService).toHaveBeenLastCalledWith("b1", "s9", {
      name: "Corte",
      durationMinutes: 40,
      price: 50,
      description: "",
    });

    const foto = { uri: "file:///s.jpg", name: "s.jpg", mimeType: "image/jpeg" };
    await casos.updateService("b1", "s9", { name: "Corte", description: "top", durationMinutes: "40", price: "50" }, foto);
    expect(imagens.upload).toHaveBeenLastCalledWith(foto, "services", "s9");
    expect(fonte.updateService).toHaveBeenLastCalledWith("b1", "s9", expect.objectContaining({ imageUrl: "https://cdn/logo.png" }));

    await expect(casos.joinAsProfessional("b1", "x".repeat(101))).rejects.toMatchObject({
      fields: { specialty: "Use até 100 caracteres." },
    });
  });

  it("exige sessão para listar as barbearias do dono", async () => {
    const { fonte } = montar();
    const sessaoVazia = new MemoryAuthSessionService();
    const casos = new OwnerUseCases(fonte, { upload: jest.fn(async () => "x") } as unknown as IImageStorageService, sessaoVazia);
    await expect(casos.listMyBarbershops()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
