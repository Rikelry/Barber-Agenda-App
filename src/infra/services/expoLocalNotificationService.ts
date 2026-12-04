// Notificações locais com expo-notifications: canal do Android, pedido de permissão do sistema
// e lembretes agendados por data. Funciona no Expo Go e no APK sem Firebase (não é push).

import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

import type { ILocalNotificationService, LocalReminder } from "@/model/services/iLocalNotificationService";

const CANAL = "lembretes";
/** Prefixo dos ids deste app, para não mexer em notificações de outra origem. */
const PREFIXO = "lembrete:";

// Com o app aberto, o lembrete também aparece como banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export class ExpoLocalNotificationService implements ILocalNotificationService {
  private canalPronto: Promise<void> | null = null;
  private semCanal = false;

  /** No Android 13+, o pedido de permissão só aparece depois que existe um canal. */
  private garantirCanal(): Promise<void> {
    if (Platform.OS !== "android") return Promise.resolve();
    // No Expo Go a criação do canal pode falhar no nativo (NullPointerException); aí seguimos sem
    // ele e o lembrete usa o canal padrão. No APK o canal é criado normalmente.
    this.canalPronto ??= Notifications.setNotificationChannelAsync(CANAL, {
      name: "Lembretes de horário",
      importance: AndroidImportance.HIGH,
    }).then(
      () => undefined,
      () => {
        this.semCanal = true;
      },
    );
    return this.canalPronto;
  }

  async requestPermission(): Promise<boolean> {
    if (Platform.OS === "web") return false;
    await this.garantirCanal();
    const atual = await Notifications.getPermissionsAsync();
    if (atual.granted) return true;
    if (!atual.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  }

  async listScheduledIds(): Promise<string[]> {
    if (Platform.OS === "web") return [];
    const agendadas = await Notifications.getAllScheduledNotificationsAsync();
    return agendadas.map((n) => n.identifier).filter((id) => id.startsWith(PREFIXO)).map((id) => id.slice(PREFIXO.length));
  }

  async schedule(reminder: LocalReminder): Promise<void> {
    if (Platform.OS === "web") return;
    await this.garantirCanal();
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIXO + reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.at,
        ...(this.semCanal ? {} : { channelId: CANAL }),
      },
    });
  }

  async cancel(id: string): Promise<void> {
    if (Platform.OS === "web") return;
    await Notifications.cancelScheduledNotificationAsync(PREFIXO + id);
  }

  async cancelAll(): Promise<void> {
    await Promise.all((await this.listScheduledIds()).map((id) => this.cancel(id)));
  }
}
