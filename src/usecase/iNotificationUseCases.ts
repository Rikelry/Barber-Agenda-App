export interface INotificationUseCases {
  /** Pede a permissão de notificação ao abrir o app (o sistema só mostra enquanto puder). */
  requestPermission(): Promise<boolean>;
  /**
   * Agenda um lembrete 1 hora antes de cada horário confirmado que ainda vai acontecer e cancela
   * os lembretes de horários que foram cancelados, recusados ou já passaram.
   */
  syncAppointmentReminders(now?: Date): Promise<void>;
  /** Ao sair da conta: apaga todos os lembretes. */
  clearReminders(): Promise<void>;
}
