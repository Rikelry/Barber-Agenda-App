// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
// src/barbershops/domain/entidades/Barbearia.ts

/**
 * Moderação (issue #30): só "aprovada" aparece para os clientes e recebe agendamentos.
 * "bloqueada" e "banida" são sanções do admin (issue #47): a bloqueada volta quando o admin
 * reativa; a banida não pode mais ser editada pelo dono.
 */
export type StatusModeracao = 'pendente' | 'aprovada' | 'rejeitada' | 'bloqueada' | 'banida'

/** Diretriz violada: motivo da denúncia e da sanção (mesma lista do app). */
export type Diretriz = 'conteudo_improprio' | 'nome_ofensivo' | 'discurso_odio' | 'assedio' | 'fraude' | 'outro'

export const DIRETRIZES: Record<Diretriz, string> = {
  conteudo_improprio: 'Fotos ou imagens ilícitas ou impróprias',
  nome_ofensivo: 'Nome ou título ofensivo ou proibido',
  discurso_odio: 'Racismo ou discurso de ódio',
  assedio: 'Bullying ou assédio',
  fraude: 'Barbearia falsa ou fraude',
  outro: 'Outro',
}

/** Último aviso do admin, mostrado ao dono. */
export interface AvisoBarbearia {
  diretriz: Diretriz
  mensagem: string
  em: string
}

export interface Barbearia {
  id: string
  name: string
  address: string
  phone: string
  ownerId: string
  avatarUrl?: string | null
  /** Ausente só ao criar: o banco põe 'pendente'. */
  moderationStatus?: StatusModeracao
  reviewedAt?: string | null
  /** Motivo da recusa, do bloqueio ou do banimento, mostrado ao dono. */
  rejectionReason?: string | null
  lastWarning?: AvisoBarbearia | null
  createdAt: string
  updatedAt: string
}

export type BarbeariaPublica = Barbearia

export function paraBarbeariaPublica(barbearia: Barbearia): BarbeariaPublica {
  return barbearia
}
