import type { IModerationDataSource } from "@/model/datasources/iModerationDataSource";
import {
  REJECTION_REASON_MAX_LENGTH,
  type Barbershop,
  type BarbershopForReview,
  type ModerationStatus,
} from "@/model/entities/barbershop";
import {
  SANCTION_MESSAGE_MAX_LENGTH,
  type BarbershopReport,
  type Guideline,
  type SanctionAction,
  type SanctionedBarbershop,
} from "@/model/entities/moderation";
import { ValidationError } from "@/model/errors";
import type { IAuthSessionService } from "@/model/services/iAuthSessionService";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";

export class ModerationUseCases implements IModerationUseCases {
  constructor(
    private readonly dataSource: IModerationDataSource,
    private readonly session: IAuthSessionService,
  ) {}

  canModerate(): boolean {
    return this.session.getSession()?.roles.includes("admin") ?? false;
  }

  async listPending(): Promise<BarbershopForReview[]> {
    const fila = await this.dataSource.listPending();
    return [...fila].sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  }

  async approve(barbershopId: string): Promise<void> {
    await this.dataSource.moderate(barbershopId, "aprovar", null);
  }

  async reject(barbershopId: string, reason: string): Promise<void> {
    const motivo = reason.trim();
    if (!motivo) throw new ValidationError<"reason">({ reason: "Informe o motivo da recusa." });
    if (motivo.length > REJECTION_REASON_MAX_LENGTH) {
      throw new ValidationError<"reason">({ reason: `Use no máximo ${REJECTION_REASON_MAX_LENGTH} caracteres.` });
    }
    await this.dataSource.moderate(barbershopId, "rejeitar", motivo);
  }

  async listReports(): Promise<BarbershopReport[]> {
    const denuncias = await this.dataSource.listReports();
    return [...denuncias].sort((a, b) => a.reportedAt.getTime() - b.reportedAt.getTime());
  }

  async dismissReport(reportId: string): Promise<void> {
    await this.dataSource.dismissReport(reportId);
  }

  listSanctioned(): Promise<SanctionedBarbershop[]> {
    return this.dataSource.listSanctioned();
  }

  availableSanctions(status: ModerationStatus | undefined): SanctionAction[] {
    if (status === "banida") return ["reativacao"];
    if (status === "bloqueada") return ["reativacao", "aviso", "banimento"];
    return ["aviso", "bloqueio", "banimento"];
  }

  async applySanction(
    barbershopId: string,
    action: SanctionAction,
    guideline: Guideline | null,
    message: string,
  ): Promise<Barbershop> {
    const mensagem = message.trim();
    if (action !== "reativacao") {
      const erros: Partial<Record<"guideline" | "message", string>> = {};
      if (!guideline) erros.guideline = "Escolha a diretriz violada.";
      if (!mensagem) erros.message = "Escreva a mensagem para o dono.";
      if (Object.keys(erros).length > 0) throw new ValidationError<"guideline" | "message">(erros);
    }
    if (mensagem.length > SANCTION_MESSAGE_MAX_LENGTH) {
      throw new ValidationError<"message">({ message: `Use no máximo ${SANCTION_MESSAGE_MAX_LENGTH} caracteres.` });
    }
    return this.dataSource.applySanction(
      barbershopId,
      action,
      action === "reativacao" ? null : guideline,
      mensagem || null,
    );
  }
}
