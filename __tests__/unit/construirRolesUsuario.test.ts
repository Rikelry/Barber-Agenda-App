import { describe, expect, it, jest } from "@jest/globals";

import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { Profissional } from "@/model/entities/Profissional";
import type { Usuario } from "@/model/entities/Usuario";
import { construirRolesUsuario } from "@/usecase/shared/construirRolesUsuario";

const USUARIO: Usuario = {
  id: "u1",
  name: "Ricardo",
  email: "ricardo@mail.com",
  phone: "11999999999",
  passwordHash: "hash",
  role: "cliente",
  avatarUrl: null,
  googleId: null,
  nameEditedAt: null,
  avatarEditedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const profissionalDe = (userId: string): Profissional => ({
  id: "p1",
  userId,
  barbershopId: "b1",
  specialty: null,
  createdAt: "2026-01-01T00:00:00.000Z",
});

const montar = (ehOwner: boolean, profissional: Profissional | null) => {
  const existePorOwnerId = jest.fn<(ownerId: string) => Promise<boolean>>().mockResolvedValue(ehOwner);
  const buscarPorUserId = jest.fn<(userId: string) => Promise<Profissional | null>>().mockResolvedValue(profissional);
  const barbeariaRepository = { existePorOwnerId } as unknown as IBarbeariaRepository;
  const profissionalRepository = { buscarPorUserId } as unknown as IProfissionalRepository;
  return { barbeariaRepository, profissionalRepository, existePorOwnerId, buscarPorUserId };
};

describe("construirRolesUsuario", () => {
  it("dá só o papel de cliente a quem não é dono nem profissional", async () => {
    const { barbeariaRepository, profissionalRepository } = montar(false, null);
    expect(await construirRolesUsuario(USUARIO, barbeariaRepository, profissionalRepository)).toEqual(["cliente"]);
  });

  it("acrescenta owner a quem tem barbearia", async () => {
    const { barbeariaRepository, profissionalRepository } = montar(true, null);
    expect(await construirRolesUsuario(USUARIO, barbeariaRepository, profissionalRepository)).toEqual([
      "cliente",
      "owner",
    ]);
  });

  it("acrescenta profissional a quem tem vínculo de barbearia", async () => {
    const { barbeariaRepository, profissionalRepository } = montar(false, profissionalDe(USUARIO.id));
    expect(await construirRolesUsuario(USUARIO, barbeariaRepository, profissionalRepository)).toEqual([
      "cliente",
      "profissional",
    ]);
  });

  it("junta owner e profissional quando a pessoa acumula os dois", async () => {
    const { barbeariaRepository, profissionalRepository } = montar(true, profissionalDe(USUARIO.id));
    expect(await construirRolesUsuario(USUARIO, barbeariaRepository, profissionalRepository)).toEqual([
      "cliente",
      "owner",
      "profissional",
    ]);
  });

  it("consulta o vínculo de owner e de profissional pelo id do usuário", async () => {
    const { barbeariaRepository, profissionalRepository, existePorOwnerId, buscarPorUserId } = montar(false, null);
    await construirRolesUsuario(USUARIO, barbeariaRepository, profissionalRepository);
    expect(existePorOwnerId).toHaveBeenCalledWith("u1");
    expect(buscarPorUserId).toHaveBeenCalledWith("u1");
  });
});
