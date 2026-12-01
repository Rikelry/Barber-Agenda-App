// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
export interface CadastrarProfissionalDTO {
  name: string
  email: string
  phone: string
  /** Só para quem ainda não tem conta; com conta, a senha dela não muda. */
  password?: string
  specialty?: string
  avatarUrl?: string | null
  barbershopId: string
  ownerId: string
}

export interface AtualizarProfissionalDTO {
  barbershopId: string
  professionalId: string
  ownerId: string
  name?: string
  phone?: string
  specialty?: string
  avatarUrl?: string | null
}

export interface RemoverProfissionalDTO {
  barbershopId: string
  professionalId: string
  ownerId: string
}

export interface ProfissionalResponseDTO {
  id: string
  barbershopId: string
  specialty: string | null
  avatarUrl?: string | null
  createdAt: string
  usuario: {
    id: string
    name: string
    email: string
    phone: string
    role: string
    avatarUrl?: string | null
  }
}
