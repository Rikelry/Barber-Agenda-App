import type { Barbershop } from "@/model/entities/barbershop";

/**
 * Diretriz violada: motivo da denúncia de uma barbearia e da sanção do administrador
 * (issue #47). Os valores são os mesmos da API.
 */
export type Guideline = "conteudo_improprio" | "nome_ofensivo" | "discurso_odio" | "assedio" | "fraude" | "outro";

/** Na ordem em que aparecem para escolher. */
export const GUIDELINES: { value: Guideline; label: string }[] = [
  { value: "conteudo_improprio", label: "Fotos ou imagens ilícitas ou impróprias" },
  { value: "nome_ofensivo", label: "Nome ou título ofensivo ou proibido" },
  { value: "discurso_odio", label: "Racismo ou discurso de ódio" },
  { value: "assedio", label: "Bullying ou assédio" },
  { value: "fraude", label: "Barbearia falsa ou fraude" },
  { value: "outro", label: "Outro" },
];

export const guidelineLabel = (guideline: Guideline): string =>
  GUIDELINES.find((g) => g.value === guideline)?.label ?? "Outro";

/** Limite do relato da denúncia e da mensagem da sanção. */
export const REPORT_DESCRIPTION_MAX_LENGTH = 300;
export const SANCTION_MESSAGE_MAX_LENGTH = 300;

/**
 * O que o administrador faz com uma barbearia: aviso (continua no app), bloqueio (sai até ser
 * reativada), banimento (sai de vez) e reativação (volta a aparecer).
 */
export type SanctionAction = "aviso" | "bloqueio" | "banimento" | "reativacao";

/** Denúncia aberta na fila do administrador. */
export type BarbershopReport = {
  id: string;
  barbershop: Barbershop;
  guideline: Guideline;
  description: string | null;
  reporterEmail: string;
  ownerName: string;
  ownerEmail: string;
  /** Avisos que a barbearia já recebeu. */
  previousWarnings: number;
  reportedAt: Date;
};

/** Barbearia bloqueada ou banida, na lista do administrador. */
export type SanctionedBarbershop = {
  barbershop: Barbershop;
  ownerName: string;
  ownerEmail: string;
};

/** Por quantos dias o último aviso aparece para o dono na Gestão. */
export const WARNING_VISIBLE_DAYS = 30;

/** O último aviso da barbearia, se foi dado nos últimos WARNING_VISIBLE_DAYS dias. */
export const recentWarning = (barbershop: Barbershop, now: Date = new Date()) => {
  const aviso = barbershop.lastWarning;
  if (!aviso) return null;
  const dias = (now.getTime() - aviso.issuedAt.getTime()) / 86400000;
  return dias <= WARNING_VISIBLE_DAYS ? aviso : null;
};

/** Aviso da moderação que o dono vê na Gestão e em Editar barbearia. */
export type ModerationNoticeStatus = "pendente" | "rejeitada" | "bloqueada" | "banida" | "aviso";

export type ModerationNoticeInfo = { status: ModerationNoticeStatus; reason: string | null };

/**
 * O que mostrar ao dono: a situação da barbearia quando ela não está aprovada; aprovada, o
 * último aviso recente (diretriz e mensagem do administrador); senão, nada.
 */
export const moderationNoticeOf = (barbershop: Barbershop, now: Date = new Date()): ModerationNoticeInfo | null => {
  const status = barbershop.moderationStatus;
  if (status && status !== "aprovada") return { status, reason: barbershop.rejectionReason ?? null };
  const aviso = recentWarning(barbershop, now);
  return aviso ? { status: "aviso", reason: `${guidelineLabel(aviso.guideline)}. ${aviso.message}` } : null;
};
