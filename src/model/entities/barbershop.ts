/** Limite de caracteres do nome da barbearia (cabe nos cards e no topo da tela da barbearia). */
export const BARBERSHOP_NAME_MAX_LENGTH = 20;

export type Barbershop = {
  id: string;
  name: string;
  address: string;
  phone: string;
  avatarUrl: string | null;
  /** Dono da barbearia (usuário). */
  ownerId?: string;
};
