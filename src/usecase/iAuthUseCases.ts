import type { Session } from "@/model/entities/session";

export type LoginForm = { email: string; password: string };
export type LoginField = keyof LoginForm;

export type RegisterForm = {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
};
export type RegisterField = keyof RegisterForm;

export type ResetPasswordForm = { newPassword: string; confirmPassword: string };
export type ResetPasswordField = keyof ResetPasswordForm;

export interface IAuthUseCases {
  /** Sessão atual ou null quando ninguém entrou. */
  getSession(): Session | null;
  /**
   * A conta entrou sem telefone: acontece com quem criou a conta pelo Google (o Google não manda
   * o telefone). Antes de usar o app, ela completa o cadastro: tipo de conta e celular.
   */
  needsProfileCompletion(): boolean;
  /** Ao abrir o app: recupera a sessão guardada no aparelho, se houver. */
  restoreSession(): Promise<Session | null>;
  login(form: LoginForm): Promise<Session>;
  /** Entra com a conta Google do aparelho; cria a conta automaticamente se ainda não existir. */
  loginWithGoogle(): Promise<Session>;
  /** Cria a conta e já entra nela. */
  register(form: RegisterForm): Promise<Session>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, form: ResetPasswordForm): Promise<void>;
  logout(): void;
  /** Atualiza token e papéis da sessão atual. */
  refreshSession(): Promise<Session | null>;
  /** Avisa quando a sessão expira (a API recusou o token); devolve a função que para de ouvir. */
  onSessionExpired(listener: () => void): () => void;
}
