import type { SavedAccount, Session } from "@/model/entities/session";

/**
 * Guarda a sessão entre aberturas do app e as contas salvas para trocar sem sair (issue #33).
 * Cada conta fica numa chave própria e a lista é só um índice pequeno (limite de ~2 KB por
 * chave do armazenamento seguro).
 */
export interface ISessionStorageService {
  /** Sessão da conta em uso. */
  load(): Promise<Session | null>;
  /** null apaga só a sessão em uso (as contas salvas continuam). */
  save(session: Session | null): Promise<void>;
  /** Contas salvas, da usada mais recentemente para a mais antiga. */
  listAccounts(): Promise<SavedAccount[]>;
  /** Sessão guardada de uma conta salva; null se o token foi descartado. */
  loadAccount(userId: string): Promise<Session | null>;
  /** Guarda (ou atualiza) a conta e a põe no topo da lista. */
  saveAccount(session: Session): Promise<void>;
  /** Descarta só o token (expirou): a conta continua na lista pedindo para entrar de novo. */
  forgetAccountToken(userId: string): Promise<void>;
  /** Tira a conta da lista e apaga o token. */
  removeAccount(userId: string): Promise<void>;
}
