import type { Session } from "@/model/entities/session";

/** Sessão do usuário logado: o token JWT que a API exige e os dados do usuário. */
export interface IAuthSessionService {
  getToken(): string | null;
  setToken(token: string | null): void;
  getSession(): Session | null;
  /** null encerra a sessão. */
  setSession(session: Session | null): void;
  /**
   * A API recusou o token (expirou ou ficou inválido): encerra a sessão e avisa quem está ouvindo.
   * Sem sessão aberta não faz nada, para vários 401 seguidos avisarem uma vez só.
   */
  expire(): void;
  /** Ouve a sessão expirar; devolve a função que para de ouvir. */
  onExpired(listener: () => void): () => void;
}
