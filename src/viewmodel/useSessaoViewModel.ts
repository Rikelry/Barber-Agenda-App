import { router } from "expo-router";
import { useEffect, useState } from "react";

import { authUseCases, notificationUseCases } from "@/di/container";
import type { IAuthUseCases } from "@/usecase/iAuthUseCases";
import type { INotificationUseCases } from "@/usecase/iNotificationUseCases";

export type SessaoState = {
  /** A sessão expirou nesta execução do app (a pessoa foi mandada de volta ao login). */
  expired: boolean;
};

export type SessaoActions = Record<string, never>;

/**
 * Fica na raiz do app: quando a API recusa o token (JWT expirado ou inválido), apaga os lembretes
 * da conta e leva para o login, de qualquer tela, com o aviso de sessão expirada.
 */
export function useSessaoViewModel(
  auth: IAuthUseCases = authUseCases,
  notifications: INotificationUseCases = notificationUseCases,
): [SessaoState, SessaoActions] {
  const [expired, setExpired] = useState(false);

  useEffect(
    () =>
      auth.onSessionExpired(() => {
        setExpired(true);
        void notifications.clearReminders();
        router.replace({ pathname: "/login", params: { sessao: "expirada" } });
      }),
    [auth, notifications],
  );

  return [{ expired }, {}];
}
