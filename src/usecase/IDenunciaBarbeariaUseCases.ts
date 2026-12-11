// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Barbearia, Diretriz } from '../model/entities/Barbearia'
import { AcaoSancao } from '../model/datasources/IDenunciaBarbeariaRepository'
import { BarbeariaEmAnalise } from './IModeracaoBarbeariaUseCases'

export interface DenunciarBarbeariaDTO {
  motivo: Diretriz
  /** Obrigatória quando o motivo é "outro". */
  descricao?: string | null
}

/** Denúncia aberta na fila do admin, com a barbearia, o dono e quem denunciou. */
export interface DenunciaParaAdmin {
  id: string
  motivo: Diretriz
  descricao: string | null
  createdAt: string
  barbearia: Barbearia
  ownerName: string
  ownerEmail: string
  reporterEmail: string
  /** Avisos que a barbearia já recebeu, para o admin decidir se bloqueia. */
  avisosAnteriores: number
}

export interface AplicarSancaoDTO {
  acao: AcaoSancao
  /** Obrigatória, menos na reativação. */
  diretriz?: Diretriz | null
  /** Mensagem ao dono; obrigatória, menos na reativação. */
  mensagem?: string | null
}

export interface IDenunciarBarbeariaUseCase {
  executar(barbershopId: string, userId: string, dados: DenunciarBarbeariaDTO): Promise<void>
}

export interface IListarDenunciasUseCase {
  executar(): Promise<DenunciaParaAdmin[]>
}

export interface IDescartarDenunciaUseCase {
  executar(denunciaId: string, adminId: string): Promise<void>
}

export interface IAplicarSancaoUseCase {
  executar(barbershopId: string, adminId: string, dados: AplicarSancaoDTO): Promise<Barbearia>
}

export interface IListarBarbeariasSancionadasUseCase {
  executar(): Promise<BarbeariaEmAnalise[]>
}
