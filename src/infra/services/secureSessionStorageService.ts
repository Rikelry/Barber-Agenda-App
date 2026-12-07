// Sessão e contas salvas no armazenamento seguro do celular (expo-secure-store). Na web, onde o
// SecureStore não existe, usa o localStorage do navegador. Cada conta salva fica numa chave
// própria (barberagenda.conta.<id>) e a lista é um índice só com nome, e-mail e foto, para
// nenhuma chave passar do limite de ~2 KB do SecureStore (issue #33).

import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type { SavedAccount, Session, UserRole } from "@/model/entities/session";
import type { ISessionStorageService } from "@/model/services/iSessionStorageService";

const CHAVE = "barberagenda.sessao";
const CHAVE_CONTAS = "barberagenda.contas";
// O SecureStore só aceita letras, números, ".", "-" e "_" na chave.
const chaveDaConta = (userId: string) => `barberagenda.conta.${userId.replace(/[^A-Za-z0-9._-]/g, "_")}`;

type SessaoGuardada = {
  token: string;
  roles: UserRole[];
  user: Omit<Session["user"], "memberSince"> & { memberSince: string };
};

const web = Platform.OS === "web";

const ler = async (chave: string): Promise<string | null> =>
  web ? (globalThis.localStorage?.getItem(chave) ?? null) : SecureStore.getItemAsync(chave);

const gravar = async (chave: string, valor: string | null): Promise<void> => {
  if (web) {
    if (valor === null) globalThis.localStorage?.removeItem(chave);
    else globalThis.localStorage?.setItem(chave, valor);
    return;
  }
  if (valor === null) await SecureStore.deleteItemAsync(chave);
  else await SecureStore.setItemAsync(chave, valor);
};

const paraTexto = (session: Session): string => {
  const guardar: SessaoGuardada = {
    ...session,
    user: { ...session.user, memberSince: session.user.memberSince.toISOString() },
  };
  return JSON.stringify(guardar);
};

const deTexto = (texto: string | null): Session | null => {
  if (!texto) return null;
  const salvo = JSON.parse(texto) as SessaoGuardada;
  if (!salvo.token || !salvo.user?.id) return null;
  return { ...salvo, user: { ...salvo.user, memberSince: new Date(salvo.user.memberSince) } };
};

export class SecureSessionStorageService implements ISessionStorageService {
  async load(): Promise<Session | null> {
    try {
      return deTexto(await ler(CHAVE));
    } catch {
      // Dado corrompido ou armazenamento indisponível: começa sem sessão.
      return null;
    }
  }

  async save(session: Session | null): Promise<void> {
    try {
      await gravar(CHAVE, session ? paraTexto(session) : null);
    } catch {
      // Não conseguir guardar não impede de usar o app; só pede login na próxima abertura.
    }
  }

  async listAccounts(): Promise<SavedAccount[]> {
    try {
      const texto = await ler(CHAVE_CONTAS);
      const lista = texto ? (JSON.parse(texto) as SavedAccount[]) : [];
      return Array.isArray(lista) ? lista.filter((c) => c && typeof c.userId === "string") : [];
    } catch {
      return [];
    }
  }

  private async gravarLista(lista: SavedAccount[]): Promise<void> {
    await gravar(CHAVE_CONTAS, lista.length > 0 ? JSON.stringify(lista) : null);
  }

  async loadAccount(userId: string): Promise<Session | null> {
    try {
      return deTexto(await ler(chaveDaConta(userId)));
    } catch {
      return null;
    }
  }

  async saveAccount(session: Session): Promise<void> {
    try {
      const { id, name, email, avatarUrl } = session.user;
      await gravar(chaveDaConta(id), paraTexto(session));
      const resto = (await this.listAccounts()).filter((c) => c.userId !== id);
      await this.gravarLista([{ userId: id, name, email, avatarUrl }, ...resto]);
    } catch {
      // Sem a conta salva, a pessoa só não consegue trocar para ela sem entrar de novo.
    }
  }

  async forgetAccountToken(userId: string): Promise<void> {
    try {
      await gravar(chaveDaConta(userId), null);
    } catch {
      // Ignora: o token vencido seria recusado pela API de qualquer jeito.
    }
  }

  async removeAccount(userId: string): Promise<void> {
    try {
      await gravar(chaveDaConta(userId), null);
      await this.gravarLista((await this.listAccounts()).filter((c) => c.userId !== userId));
    } catch {
      // Ignora: na pior hipótese a conta continua na lista e pede para entrar de novo.
    }
  }
}
