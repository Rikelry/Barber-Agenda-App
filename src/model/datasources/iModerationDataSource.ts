import type { Barbershop, BarbershopForReview } from "@/model/entities/barbershop";

export type ModerationDecision = "aprovar" | "rejeitar";

/** Fila de moderação de barbearias (só administradores, issue #30). */
export interface IModerationDataSource {
  listPending(): Promise<BarbershopForReview[]>;
  moderate(barbershopId: string, decision: ModerationDecision, reason: string | null): Promise<Barbershop>;
}
