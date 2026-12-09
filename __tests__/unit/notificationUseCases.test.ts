import { describe, expect, it, jest } from "@jest/globals";

import type { AppointmentData, IAppointmentDataSource } from "@/model/datasources/iAppointmentDataSource";
import type { IBarbershopDataSource } from "@/model/datasources/iBarbershopDataSource";
import type { ILocalNotificationService, LocalReminder } from "@/model/services/iLocalNotificationService";
import { NotificationUseCases } from "@/usecase/notificationUseCases";

/** Segunda, 30/11/2026, 10:00. */
const AGORA = new Date(2026, 10, 30, 10, 0);

const agendamento = (id: string, startsAt: Date, status: AppointmentData["status"]): AppointmentData => ({
  id,
  barbershopId: "b1",
  professionalId: "p1",
  professionalName: "Alessandro",
  serviceId: "s1",
  serviceName: "Corte",
  durationMinutes: 30,
  startsAt,
  endsAt: new Date(startsAt.getTime() + 30 * 60000),
  status,
});

const montar = (lista: AppointmentData[], jaAgendados: string[] = []) => {
  const agendados: LocalReminder[] = [];
  const notificacoes: jest.Mocked<ILocalNotificationService> = {
    requestPermission: jest.fn(async () => true),
    listScheduledIds: jest.fn(async () => jaAgendados),
    schedule: jest.fn(async (r: LocalReminder) => {
      agendados.push(r);
    }),
    cancel: jest.fn(async () => undefined),
    cancelAll: jest.fn(async () => undefined),
  };
  const agendamentos = { listMine: jest.fn(async () => lista) } as unknown as IAppointmentDataSource;
  const barbearias = {
    getBarbershop: jest.fn(async () => ({ id: "b1", name: "Don Corleone", address: "", phone: "", avatarUrl: null })),
  } as unknown as IBarbershopDataSource;
  return { notificacoes, agendados, casos: new NotificationUseCases(notificacoes, agendamentos, barbearias) };
};

describe("NotificationUseCases", () => {
  it("agenda o lembrete 1 hora antes só dos confirmados que ainda vão acontecer", async () => {
    const { agendados, casos } = montar([
      agendamento("confirmado", new Date(2026, 10, 30, 15, 0), "confirmed"),
      agendamento("pendente", new Date(2026, 10, 30, 16, 0), "pending"),
      agendamento("cancelado", new Date(2026, 10, 30, 17, 0), "cancelled"),
      agendamento("passou", new Date(2026, 10, 30, 9, 0), "confirmed"),
      // Começa em 40 min: o lembrete de 1 hora antes já passou, então não agenda.
      agendamento("em-cima", new Date(2026, 10, 30, 10, 40), "confirmed"),
    ]);
    await casos.syncAppointmentReminders(AGORA);
    expect(agendados.map((r) => r.id)).toEqual(["confirmado"]);
    expect(agendados[0]?.at).toEqual(new Date(2026, 10, 30, 14, 0));
    expect(agendados[0]?.body).toBe("Corte às 15:00 com Alessandro, na Don Corleone.");
  });

  it("cancela lembretes de horários que não estão mais confirmados", async () => {
    const { notificacoes, casos } = montar([agendamento("a1", new Date(2026, 11, 2, 15, 0), "confirmed")], ["a1", "a2"]);
    await casos.syncAppointmentReminders(AGORA);
    expect(notificacoes.cancel).toHaveBeenCalledWith("a2");
    expect(notificacoes.cancel).not.toHaveBeenCalledWith("a1");
  });

  it("pedir permissão não quebra se o aparelho recusar ou falhar; sair apaga os lembretes", async () => {
    const { notificacoes, casos } = montar([]);
    notificacoes.requestPermission.mockRejectedValueOnce(new Error("sem módulo"));
    expect(await casos.requestPermission()).toBe(false);
    await casos.clearReminders();
    expect(notificacoes.cancelAll).toHaveBeenCalled();
  });

  it("usa nome padrão quando a barbearia falha e busca cada barbearia só uma vez", async () => {
    const agendados: LocalReminder[] = [];
    const notificacoes: jest.Mocked<ILocalNotificationService> = {
      requestPermission: jest.fn(async () => true),
      listScheduledIds: jest.fn(async () => []),
      schedule: jest.fn(async (r: LocalReminder) => {
        agendados.push(r);
      }),
      cancel: jest.fn(async () => undefined),
      cancelAll: jest.fn(async () => undefined),
    };
    const agendamentos = {
      listMine: jest.fn(async () => [
        agendamento("x1", new Date(2026, 10, 30, 15, 0), "confirmed"),
        agendamento("x2", new Date(2026, 10, 30, 16, 0), "confirmed"),
      ]),
    } as unknown as IAppointmentDataSource;
    const getBarbershop = jest.fn(async () => {
      throw new Error("offline");
    });
    const casos = new NotificationUseCases(notificacoes, agendamentos, {
      getBarbershop,
    } as unknown as IBarbershopDataSource);

    await casos.syncAppointmentReminders(AGORA);

    expect(getBarbershop).toHaveBeenCalledTimes(1);
    expect(agendados.map((r) => r.id)).toEqual(["x1", "x2"]);
    expect(agendados[0]?.body).toContain("na a barbearia.");
  });

  it("sair não quebra se falhar ao cancelar todos os lembretes", async () => {
    const { notificacoes, casos } = montar([]);
    notificacoes.cancelAll.mockRejectedValueOnce(new Error("sem módulo"));
    await expect(casos.clearReminders()).resolves.toBeUndefined();
  });
});
