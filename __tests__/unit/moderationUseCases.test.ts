import { describe, expect, it, jest } from "@jest/globals";

import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import type { IModerationDataSource } from "@/model/datasources/iModerationDataSource";
import type { BarbershopForReview } from "@/model/entities/barbershop";
import { ValidationError } from "@/model/errors";
import { ModerationUseCases } from "@/usecase/moderationUseCases";

import { SESSAO } from "../helpers/authFalso";

const item = (id: string, dia: number): BarbershopForReview => ({
  barbershop: { id, name: `Barbearia ${id}`, address: "Rua A", phone: "86999990000", avatarUrl: null, moderationStatus: "pendente" },
  ownerName: "Zé",
  ownerEmail: "ze@mail.com",
  submittedAt: new Date(2026, 11, dia),
});

const montar = (roles: ("cliente" | "admin")[]) => {
  const fonte = {
    listPending: jest.fn(async () => [item("nova", 7), item("antiga", 5)]),
    moderate: jest.fn(async () => item("x", 1).barbershop),
  } as jest.Mocked<IModerationDataSource>;
  const sessao = new MemoryAuthSessionService();
  sessao.setSession({ ...SESSAO, roles });
  return { fonte, casos: new ModerationUseCases(fonte, sessao) };
};

describe("ModerationUseCases", () => {
  it("só administradores moderam", () => {
    expect(montar(["cliente"]).casos.canModerate()).toBe(false);
    expect(montar(["cliente", "admin"]).casos.canModerate()).toBe(true);
  });

  it("a fila vem da mais antiga para a mais nova", async () => {
    const { casos } = montar(["admin"]);
    expect((await casos.listPending()).map((i) => i.barbershop.id)).toEqual(["antiga", "nova"]);
  });

  it("aprova sem motivo e recusa só com motivo", async () => {
    const { fonte, casos } = montar(["admin"]);
    await casos.approve("b1");
    expect(fonte.moderate).toHaveBeenCalledWith("b1", "aprovar", null);

    await expect(casos.reject("b1", "   ")).rejects.toBeInstanceOf(ValidationError);
    await expect(casos.reject("b1", "x".repeat(301))).rejects.toMatchObject({
      fields: { reason: "Use no máximo 300 caracteres." },
    });
    await casos.reject("b1", "  Nome impróprio ");
    expect(fonte.moderate).toHaveBeenLastCalledWith("b1", "rejeitar", "Nome impróprio");
  });
});
