import type { IModerationDataSource } from "@/model/datasources/iModerationDataSource";
import { REJECTION_REASON_MAX_LENGTH, type BarbershopForReview } from "@/model/entities/barbershop";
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
}
