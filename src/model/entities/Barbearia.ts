// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
// src/barbershops/domain/entidades/Barbearia.ts

/** Moderação (issue #30): só "aprovada" aparece para os clientes e recebe agendamentos. */
export type StatusModeracao = 'pendente' | 'aprovada' | 'rejeitada'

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
  /** Motivo da recusa, mostrado ao dono. */
  rejectionReason?: string | null
  createdAt: string
  updatedAt: string
}

export type BarbeariaPublica = Barbearia

export function paraBarbeariaPublica(barbearia: Barbearia): BarbeariaPublica {
  return barbearia
}
