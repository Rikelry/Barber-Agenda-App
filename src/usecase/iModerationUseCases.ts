import type { BarbershopForReview } from "@/model/entities/barbershop";

/** Moderação de barbearias novas pelo administrador (issue #30). */
export interface IModerationUseCases {
  /** Só administradores. */
  canModerate(): boolean;
  /** Fila das barbearias aguardando análise, da mais antiga para a mais nova. */
  listPending(): Promise<BarbershopForReview[]>;
  approve(barbershopId: string): Promise<void>;
  /** O motivo é obrigatório: o dono vê no app e por e-mail. */
  reject(barbershopId: string, reason: string): Promise<void>;
}
