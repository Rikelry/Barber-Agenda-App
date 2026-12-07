import type { User } from "@/model/entities/user";

/** Papéis do usuário na API: o mesmo usuário pode ser cliente, profissional e dono. */
/** "admin" modera barbearias novas (issue #30). */
export type UserRole = "cliente" | "profissional" | "owner" | "admin";

/** Conta guardada no aparelho para trocar sem sair (issue #33): só o que aparece na lista. */
export type SavedAccount = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
};

/** Até quantas contas o aparelho guarda; ao passar, sai a usada há mais tempo. */
export const MAX_SAVED_ACCOUNTS = 5;

/** Usuário logado e o token JWT que a API exige. */
export type Session = {
  token: string;
  user: User;
  roles: UserRole[];
};
