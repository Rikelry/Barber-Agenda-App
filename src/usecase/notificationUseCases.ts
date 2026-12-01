import type { IAppointmentDataSource } from "@/model/datasources/iAppointmentDataSource";
import type { IBarbershopDataSource } from "@/model/datasources/iBarbershopDataSource";
import type { ILocalNotificationService } from "@/model/services/iLocalNotificationService";
import type { INotificationUseCases } from "@/usecase/iNotificationUseCases";

/** O lembrete chega 1 hora antes do horário. */
const ANTECEDENCIA_MIN = 60;

const doisDigitos = (n: number) => String(n).padStart(2, "0");
const hora = (d: Date) => `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;

/** Lembretes locais dos horários do cliente (sem servidor de push). */
export class NotificationUseCases implements INotificationUseCases {
  constructor(
    private readonly notifications: ILocalNotificationService,
    private readonly appointments: IAppointmentDataSource,
    private readonly barbershops: IBarbershopDataSource,
  ) {}

  requestPermission(): Promise<boolean> {
    return this.notifications.requestPermission().catch(() => false);
  }

  async syncAppointmentReminders(now: Date = new Date()): Promise<void> {
    const [lista, agendados] = await Promise.all([this.appointments.listMine(), this.notifications.listScheduledIds()]);
    const aLembrar = lista.filter(
      (a) => a.status === "confirmed" && a.startsAt.getTime() - ANTECEDENCIA_MIN * 60000 > now.getTime(),
    );
    const manter = new Set(aLembrar.map((a) => a.id));
    await Promise.all(agendados.filter((id) => !manter.has(id)).map((id) => this.notifications.cancel(id)));

    const nomes = new Map<string, string>();
    for (const a of aLembrar) {
      if (!nomes.has(a.barbershopId)) {
        const barbearia = await this.barbershops.getBarbershop(a.barbershopId).catch(() => null);
        nomes.set(a.barbershopId, barbearia?.name ?? "a barbearia");
      }
    }
    // Agendar de novo com o mesmo id substitui o anterior: cobre horários que foram remarcados.
    await Promise.all(
      aLembrar.map((a) =>
        this.notifications.schedule({
          id: a.id,
          title: "Seu horário é daqui a 1 hora",
          body: `${a.serviceName} às ${hora(a.startsAt)} com ${a.professionalName}, na ${nomes.get(a.barbershopId)}.`,
          at: new Date(a.startsAt.getTime() - ANTECEDENCIA_MIN * 60000),
        }),
      ),
    );
  }

  clearReminders(): Promise<void> {
    return this.notifications.cancelAll().catch(() => undefined);
  }
}
