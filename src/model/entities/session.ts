import type { User } from "@/model/entities/user";

/** Papéis do usuário na API: o mesmo usuário pode ser cliente, profissional e dono. */
/** "admin" modera barbearias novas (issue #30). */
export type UserRole = "cliente" | "profissional" | "owner" | "admin";

/** Usuário logado e o token JWT que a API exige. */
export type Session = {
  token: string;
  user: User;
  roles: UserRole[];
};
