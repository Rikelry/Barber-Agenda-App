import type { User } from "@/model/entities/user";

export type ProfileForm = {
  name: string;
  phone: string;
  currentPassword: string;
  newPassword: string;
};

export type ProfileField = keyof ProfileForm;

export interface IProfileUseCases {
  getProfile(): Promise<User>;
  /** Valida e salva os dados; troca a senha só quando a nova foi preenchida. */
  saveProfile(form: ProfileForm): Promise<User>;
  /** Completar cadastro (conta do Google): grava o celular mantendo o nome. Erros por campo em ValidationError. */
  completeProfile(name: string, phone: string): Promise<User>;
  /** Exclui a conta: dados pessoais apagados, horários futuros cancelados e, se for dono, a barbearia sai junto. */
  deleteAccount(): Promise<void>;
}
