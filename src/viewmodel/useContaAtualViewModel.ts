import { useEffect, useState } from "react";

import { authUseCases } from "@/di/container";
import type { IAuthUseCases } from "@/usecase/iAuthUseCases";

export type ContaAtualState = {
  /** Muda quando a conta em uso muda: usado como key das abas para remontá-las do zero. */
  accountKey: string;
};

export type ContaAtualActions = Record<string, never>;

const chave = (userId: string | null | undefined) => userId ?? "sem-conta";

/**
 * Fica no layout das abas (issue #33): ao trocar de conta, as abas já montadas (Início, Agendas,
 * Trabalho, Perfil) recomeçam com os dados da conta nova, sem sobrar nada da anterior.
 */
export function useContaAtualViewModel(auth: IAuthUseCases = authUseCases): [ContaAtualState, ContaAtualActions] {
  const [accountKey, setAccountKey] = useState(() => chave(auth.getSession()?.user.id));

  useEffect(() => auth.onAccountChange((userId) => setAccountKey(chave(userId))), [auth]);

  return [{ accountKey }, {}];
}
