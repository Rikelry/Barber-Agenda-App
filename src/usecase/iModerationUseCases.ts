import type { Barbershop, BarbershopForReview, ModerationStatus } from "@/model/entities/barbershop";
import type { BarbershopReport, Guideline, SanctionAction, SanctionedBarbershop } from "@/model/entities/moderation";

/** Moderação de barbearias pelo administrador: novas (issue #30), denúncias e sanções (issue #47). */
export interface IModerationUseCases {
  /** Só administradores. */
  canModerate(): boolean;
  /** Fila das barbearias aguardando análise, da mais antiga para a mais nova. */
  listPending(): Promise<BarbershopForReview[]>;
  approve(barbershopId: string): Promise<void>;
  /** O motivo é obrigatório: o dono vê no app e por e-mail. */
  reject(barbershopId: string, reason: string): Promise<void>;
  /** Denúncias abertas, da mais antiga para a mais nova. */
  listReports(): Promise<BarbershopReport[]>;
  /** A denúncia não procede: sai da fila sem sanção. */
  dismissReport(reportId: string): Promise<void>;
  /** Bloqueadas e banidas, para reativar. */
  listSanctioned(): Promise<SanctionedBarbershop[]>;
  /** O que dá para fazer com a barbearia na situação em que ela está. */
  availableSanctions(status: ModerationStatus | undefined): SanctionAction[];
  /** Aviso, bloqueio e banimento pedem a diretriz e a mensagem ao dono; reativar, não. */
  applySanction(
    barbershopId: string,
    action: SanctionAction,
    guideline: Guideline | null,
    message: string,
  ): Promise<Barbershop>;
}
