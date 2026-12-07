import type { SavedAccount, Session } from "@/model/entities/session";

/** Conta salva na lista de "Trocar de conta". */
export type AccountOption = SavedAccount & {
  /** Conta em uso agora. */
  active: boolean;
  /** Token vencido ou descartado: tocar nela pede para entrar de novo. */
  needsLogin: boolean;
};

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
  /** Contas salvas no aparelho, a em uso primeiro (trocar de conta, issue #33). */
  listAccounts(): Promise<AccountOption[]>;
  /**
   * Passa a usar outra conta salva, sem sair das outras. Token vencido: lança DomainError
   * REAUTH_REQUIRED e a pessoa entra de novo nessa conta.
   */
  switchAccount(userId: string): Promise<Session>;
  /** Tira uma conta (que não está em uso) da lista do aparelho. */
  removeAccount(userId: string): Promise<void>;
  /**
   * Sai da conta em uso e a tira da lista. Se houver outra conta salva válida, passa para ela e a
   * devolve; senão devolve null (vai para a entrada).
   */
  signOut(): Promise<Session | null>;
  /** Avisa quando a conta em uso muda (trocou, entrou ou saiu); devolve a função que para de ouvir. */
  onAccountChange(listener: (userId: string | null) => void): () => void;
}
