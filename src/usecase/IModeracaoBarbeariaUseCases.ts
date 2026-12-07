// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Barbearia } from '../model/entities/Barbearia'
import { Role } from '../model/entities/Usuario'

/** Quem está vendo: o detalhe de uma barbearia não aprovada só aparece para o dono e o admin. */
export interface Visitante {
  id: string
  roles: Role[]
}

/** Barbearia na fila de moderação, com o dono para o admin conferir. */
export interface BarbeariaEmAnalise extends Barbearia {
  ownerName: string
  ownerEmail: string
}

export interface ModerarBarbeariaDTO {
  decisao: 'aprovar' | 'rejeitar'
  /** Obrigatório ao rejeitar: o dono vê esse motivo no app e por e-mail. */
  motivo?: string | null
}

export interface IListarBarbeariasEmAnaliseUseCase {
  executar(): Promise<BarbeariaEmAnalise[]>
}

export interface IModerarBarbeariaUseCase {
  executar(barbershopId: string, adminId: string, dados: ModerarBarbeariaDTO): Promise<Barbearia>
}
