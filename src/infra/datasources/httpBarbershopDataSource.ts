// Barbearias, profissionais e serviços da API (/barbershops/...). Converte os DTOs do servidor
// (src/infra/http/dtos) nas entidades do domínio.

import type {
  BarbershopData,
  BarbershopSummary,
  IBarbershopDataSource,
  ProfessionalData,
  ProfessionalUpdate,
  ServiceData,
} from "@/model/datasources/iBarbershopDataSource";
import type { Barbershop, BarbershopForReview, ModerationStatus } from "@/model/entities/barbershop";
import type { BarbershopReport, Guideline, SanctionAction, SanctionedBarbershop } from "@/model/entities/moderation";
import type { IModerationDataSource, ModerationDecision } from "@/model/datasources/iModerationDataSource";
import type { BusinessHours } from "@/model/entities/businessHours";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";
import { DomainError } from "@/model/errors";
import type { IApiService } from "@/model/services/iApiService";

type BarbershopDto = {
  id: string;
  ownerId?: string;
  name: string;
  address: string;
  phone: string;
  avatarUrl?: string | null;
  moderationStatus?: ModerationStatus;
  rejectionReason?: string | null;
  lastWarning?: { diretriz: Guideline; mensagem: string; em: string } | null;
};

type ProfessionalDto = {
  id: string;
  barbershopId: string;
  specialty: string | null;
  avatarUrl?: string | null;
  /** O cadastro devolve os dados do usuário aninhados; a listagem os devolve no próprio objeto. */
  usuario?: { id: string; name: string; email: string; phone: string; avatarUrl?: string | null };
  name?: string;
  email?: string;
  phone?: string;
};

type ServiceDto = {
  id: string;
  barbershopId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number | string;
  imageUrl?: string | null;
  avatarUrl?: string | null;
};

const asList = <T>(data: unknown): T[] => {
  if (!Array.isArray(data)) {
    throw new DomainError("O servidor respondeu num formato inesperado.", "INVALID_DATA");
  }
  return data as T[];
};

export const toBarbershop = (dto: BarbershopDto): Barbershop => ({
  id: dto.id,
  name: dto.name,
  address: dto.address,
  phone: dto.phone,
  avatarUrl: dto.avatarUrl ?? null,
  ...(dto.ownerId && { ownerId: dto.ownerId }),
  ...(dto.moderationStatus && { moderationStatus: dto.moderationStatus }),
  ...(dto.rejectionReason && { rejectionReason: dto.rejectionReason }),
  ...(dto.lastWarning && {
    lastWarning: {
      guideline: dto.lastWarning.diretriz,
      message: dto.lastWarning.mensagem,
      issuedAt: new Date(dto.lastWarning.em),
    },
  }),
});

export const toProfessional = (dto: ProfessionalDto): Professional => ({
  id: dto.id,
  barbershopId: dto.barbershopId,
  name: dto.usuario?.name ?? dto.name ?? "",
  email: dto.usuario?.email ?? dto.email ?? "",
  phone: dto.usuario?.phone ?? dto.phone ?? "",
  specialty: dto.specialty,
  avatarUrl: dto.avatarUrl ?? dto.usuario?.avatarUrl ?? null,
});

export const toService = (dto: ServiceDto): Service => ({
  id: dto.id,
  barbershopId: dto.barbershopId,
  name: dto.name,
  description: dto.description,
  durationMinutes: dto.durationMinutes,
  price: Number(dto.price),
  imageUrl: dto.imageUrl ?? dto.avatarUrl ?? null,
});

type HoursDto = { dayOfWeek: number; openTime: string; closeTime: string };

const toHours = (h: HoursDto): BusinessHours => ({
  dayOfWeek: h.dayOfWeek,
  openTime: h.openTime.slice(0, 5),
  closeTime: h.closeTime.slice(0, 5),
});

const segment = (id: string) => encodeURIComponent(id);

type BarbershopForReviewDto = BarbershopDto & { ownerName?: string; ownerEmail?: string; createdAt?: string };

type ReportDto = {
  id: string;
  motivo: Guideline;
  descricao: string | null;
  createdAt: string;
  barbearia: BarbershopDto;
  ownerName?: string;
  ownerEmail?: string;
  reporterEmail?: string;
  avisosAnteriores?: number;
};

/** Também atende a fila de moderação do administrador (/barbershops/moderacao, issue #30). */
export class HttpBarbershopDataSource implements IBarbershopDataSource, IModerationDataSource {
  constructor(private readonly http: IApiService) {}

  async listBarbershops(): Promise<Barbershop[]> {
    return asList<BarbershopDto>(await this.http.get("/barbershops")).map(toBarbershop);
  }

  async listBarbershopSummaries(): Promise<BarbershopSummary[]> {
    const lista = asList<BarbershopDto & { services?: ServiceDto[]; hours?: HoursDto[] }>(
      await this.http.get("/barbershops?include=resumo"),
    );
    return lista.map((dto) => ({
      barbershop: toBarbershop(dto),
      services: (dto.services ?? []).map(toService),
      hours: (dto.hours ?? []).map(toHours),
    }));
  }

  async listMyBarbershops(): Promise<Barbershop[]> {
    return asList<BarbershopDto>(await this.http.get("/barbershops?scope=mine")).map(toBarbershop);
  }

  async getBarbershop(id: string): Promise<Barbershop> {
    return toBarbershop(await this.http.get<BarbershopDto>(`/barbershops/${segment(id)}`));
  }

  async reportBarbershop(barbershopId: string, guideline: Guideline, description: string | null): Promise<void> {
    await this.http.post(`/barbershops/${segment(barbershopId)}/denunciar`, { motivo: guideline, descricao: description });
  }

  async listProfessionals(barbershopId: string): Promise<Professional[]> {
    return asList<ProfessionalDto>(
      await this.http.get(`/barbershops/${segment(barbershopId)}/professionals`),
    ).map(toProfessional);
  }

  async getProfessional(barbershopId: string, professionalId: string): Promise<Professional> {
    return toProfessional(
      await this.http.get<ProfessionalDto>(
        `/barbershops/${segment(barbershopId)}/professionals/${segment(professionalId)}`,
      ),
    );
  }

  async listServices(barbershopId: string): Promise<Service[]> {
    return asList<ServiceDto>(await this.http.get(`/barbershops/${segment(barbershopId)}/services`)).map(
      toService,
    );
  }

  async listBusinessHours(barbershopId: string): Promise<BusinessHours[]> {
    return asList<HoursDto>(await this.http.get(`/barbershops/${segment(barbershopId)}/hours`)).map(toHours);
  }

  async createBarbershop(data: BarbershopData): Promise<Barbershop> {
    return toBarbershop(await this.http.post<BarbershopDto>("/barbershops", data));
  }

  async updateBarbershop(id: string, data: Partial<BarbershopData>): Promise<Barbershop> {
    return toBarbershop(await this.http.patch<BarbershopDto>(`/barbershops/${segment(id)}`, data));
  }

  async saveBusinessHours(barbershopId: string, hours: BusinessHours): Promise<void> {
    // O schema do backend (CriarHorarioSchema) também pede o barbershopId no corpo.
    await this.http.post(`/barbershops/${segment(barbershopId)}/hours`, { barbershopId, ...hours });
  }

  async createProfessional(barbershopId: string, data: ProfessionalData): Promise<Professional> {
    return toProfessional(await this.http.post<ProfessionalDto>(`/barbershops/${segment(barbershopId)}/professionals`, data));
  }

  async joinAsProfessional(barbershopId: string, specialty?: string): Promise<Professional> {
    return toProfessional(
      await this.http.post<ProfessionalDto>(
        `/barbershops/${segment(barbershopId)}/professionals/me`,
        specialty ? { specialty } : {},
      ),
    );
  }

  async updateProfessional(barbershopId: string, professionalId: string, data: ProfessionalUpdate): Promise<Professional> {
    return toProfessional(
      await this.http.patch<ProfessionalDto>(
        `/barbershops/${segment(barbershopId)}/professionals/${segment(professionalId)}`,
        data,
      ),
    );
  }

  async removeProfessional(barbershopId: string, professionalId: string): Promise<void> {
    await this.http.delete(`/barbershops/${segment(barbershopId)}/professionals/${segment(professionalId)}`);
  }

  async createService(barbershopId: string, data: ServiceData): Promise<Service> {
    return toService(await this.http.post<ServiceDto>(`/barbershops/${segment(barbershopId)}/services`, data));
  }

  async updateService(barbershopId: string, serviceId: string, data: Partial<ServiceData>): Promise<Service> {
    return toService(
      await this.http.patch<ServiceDto>(`/barbershops/${segment(barbershopId)}/services/${segment(serviceId)}`, data),
    );
  }

  async listPending(): Promise<BarbershopForReview[]> {
    return asList<BarbershopForReviewDto>(await this.http.get("/barbershops/moderacao")).map((dto) => ({
      barbershop: toBarbershop(dto),
      ownerName: dto.ownerName ?? "",
      ownerEmail: dto.ownerEmail ?? "",
      submittedAt: new Date(dto.createdAt ?? Date.now()),
    }));
  }

  async moderate(barbershopId: string, decision: ModerationDecision, reason: string | null): Promise<Barbershop> {
    return toBarbershop(
      await this.http.post<BarbershopDto>(`/barbershops/${segment(barbershopId)}/moderacao`, {
        decisao: decision,
        motivo: reason,
      }),
    );
  }

  async listReports(): Promise<BarbershopReport[]> {
    return asList<ReportDto>(await this.http.get("/barbershops/denuncias")).map((dto) => ({
      id: dto.id,
      barbershop: toBarbershop(dto.barbearia),
      guideline: dto.motivo,
      description: dto.descricao ?? null,
      reporterEmail: dto.reporterEmail ?? "",
      ownerName: dto.ownerName ?? "",
      ownerEmail: dto.ownerEmail ?? "",
      previousWarnings: dto.avisosAnteriores ?? 0,
      reportedAt: new Date(dto.createdAt),
    }));
  }

  async dismissReport(reportId: string): Promise<void> {
    await this.http.post(`/barbershops/denuncias/${segment(reportId)}/descartar`, {});
  }

  async listSanctioned(): Promise<SanctionedBarbershop[]> {
    return asList<BarbershopForReviewDto>(await this.http.get("/barbershops/sancionadas")).map((dto) => ({
      barbershop: toBarbershop(dto),
      ownerName: dto.ownerName ?? "",
      ownerEmail: dto.ownerEmail ?? "",
    }));
  }

  async applySanction(
    barbershopId: string,
    action: SanctionAction,
    guideline: Guideline | null,
    message: string | null,
  ): Promise<Barbershop> {
    return toBarbershop(
      await this.http.post<BarbershopDto>(`/barbershops/${segment(barbershopId)}/sancoes`, {
        acao: action,
        diretriz: guideline,
        mensagem: message,
      }),
    );
  }
}
