import type { Barbershop, BarbershopForReview } from "@/model/entities/barbershop";
import type { BarbershopReport, Guideline, SanctionAction, SanctionedBarbershop } from "@/model/entities/moderation";

export type ModerationDecision = "aprovar" | "rejeitar";

/** Moderação de barbearias (só administradores): fila de novas (issue #30), denúncias e sanções (issue #47). */
export interface IModerationDataSource {
  listPending(): Promise<BarbershopForReview[]>;
  moderate(barbershopId: string, decision: ModerationDecision, reason: string | null): Promise<Barbershop>;
  listReports(): Promise<BarbershopReport[]>;
  dismissReport(reportId: string): Promise<void>;
  /** Bloqueadas e banidas. */
  listSanctioned(): Promise<SanctionedBarbershop[]>;
  applySanction(
    barbershopId: string,
    action: SanctionAction,
    guideline: Guideline | null,
    message: string | null,
  ): Promise<Barbershop>;
}
