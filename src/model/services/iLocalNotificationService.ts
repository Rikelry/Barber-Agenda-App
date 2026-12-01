/** Lembrete agendado no próprio aparelho (não depende de servidor de push). */
export type LocalReminder = {
  /** Identificador estável: agendar de novo com o mesmo id substitui o anterior. */
  id: string;
  title: string;
  body: string;
  at: Date;
};

/** Notificações locais do aparelho: permissão e lembretes agendados. */
export interface ILocalNotificationService {
  /** Mostra o pedido de permissão do sistema quando ainda pode; true se as notificações estão liberadas. */
  requestPermission(): Promise<boolean>;
  /** Ids dos lembretes deste app já agendados. */
  listScheduledIds(): Promise<string[]>;
  schedule(reminder: LocalReminder): Promise<void>;
  cancel(id: string): Promise<void>;
  cancelAll(): Promise<void>;
}
