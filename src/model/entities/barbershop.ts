import type { Guideline } from "@/model/entities/moderation";

/** Limite de caracteres do nome da barbearia (cabe nos cards e no topo da tela da barbearia). */
export const BARBERSHOP_NAME_MAX_LENGTH = 20;

/**
 * Moderação (issue #30): a barbearia nova fica "pendente" até um administrador aprovar; só
 * "aprovada" aparece para os clientes. Recusada, o dono vê o motivo, corrige e reenvia.
 * Sanções do administrador (issue #47): "bloqueada" sai do app até ser reativada; "banida" sai
 * de vez e o dono não edita mais.
 */
export type ModerationStatus = "pendente" | "aprovada" | "rejeitada" | "bloqueada" | "banida";

/** Último aviso do administrador, mostrado ao dono. */
export type BarbershopWarning = {
  guideline: Guideline;
  message: string;
  issuedAt: Date;
};

/** Tamanho máximo do motivo da recusa. */
export const REJECTION_REASON_MAX_LENGTH = 300;

export type Barbershop = {
  id: string;
  name: string;
  address: string;
  phone: string;
  avatarUrl: string | null;
  /** Dono da barbearia (usuário). */
  ownerId?: string;
  /** Ausente nas listagens públicas, que só trazem aprovadas. */
  moderationStatus?: ModerationStatus;
  /** Motivo da recusa, do bloqueio ou do banimento. */
  rejectionReason?: string | null;
  lastWarning?: BarbershopWarning | null;
};

/** Barbearia na fila do administrador, com o dono para conferir. */
export type BarbershopForReview = {
  barbershop: Barbershop;
  ownerName: string;
  ownerEmail: string;
  submittedAt: Date;
};
