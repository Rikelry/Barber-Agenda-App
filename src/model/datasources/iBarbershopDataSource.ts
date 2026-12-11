import type { Barbershop } from "@/model/entities/barbershop";
import type { BusinessHours } from "@/model/entities/businessHours";
import type { Guideline } from "@/model/entities/moderation";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";

export type BarbershopData = { name: string; address: string; phone: string; avatarUrl?: string | null };
/** Sem password: a pessoa já tem conta no app e entra na equipe com ela. */
export type ProfessionalData = { name: string; email: string; phone: string; password?: string; specialty?: string };
export type ProfessionalUpdate = { name?: string; phone?: string; specialty?: string };
export type ServiceData = {
  name: string;
  description?: string;
  durationMinutes: number;
  price: number;
  imageUrl?: string | null;
};

/** Barbearia com serviços e horários, numa chamada só (vitrine do Início). */
export type BarbershopSummary = { barbershop: Barbershop; services: Service[]; hours: BusinessHours[] };

export interface IBarbershopDataSource {
  listBarbershops(): Promise<Barbershop[]>;
  listBarbershopSummaries(): Promise<BarbershopSummary[]>;
  getBarbershop(id: string): Promise<Barbershop>;
  /** Denúncia de barbearia (issue #47): vai para a fila do administrador. */
  reportBarbershop(barbershopId: string, guideline: Guideline, description: string | null): Promise<void>;
  /** As do usuário logado em qualquer status de moderação (Minhas barbearias). */
  listMyBarbershops(): Promise<Barbershop[]>;
  listProfessionals(barbershopId: string): Promise<Professional[]>;
  getProfessional(barbershopId: string, professionalId: string): Promise<Professional>;
  listServices(barbershopId: string): Promise<Service[]>;
  listBusinessHours(barbershopId: string): Promise<BusinessHours[]>;
  createBarbershop(data: BarbershopData): Promise<Barbershop>;
  updateBarbershop(id: string, data: Partial<BarbershopData>): Promise<Barbershop>;
  /** Cria ou atualiza o horário de um dia (a API não apaga dias). */
  saveBusinessHours(barbershopId: string, hours: BusinessHours): Promise<void>;
  createProfessional(barbershopId: string, data: ProfessionalData): Promise<Professional>;
  /** O dono logado passa a atender na própria barbearia, com a mesma conta. */
  joinAsProfessional(barbershopId: string, specialty?: string): Promise<Professional>;
  updateProfessional(barbershopId: string, professionalId: string, data: ProfessionalUpdate): Promise<Professional>;
  removeProfessional(barbershopId: string, professionalId: string): Promise<void>;
  createService(barbershopId: string, data: ServiceData): Promise<Service>;
  updateService(barbershopId: string, serviceId: string, data: Partial<ServiceData>): Promise<Service>;
}
