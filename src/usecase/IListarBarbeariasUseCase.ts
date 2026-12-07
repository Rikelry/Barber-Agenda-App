// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Barbearia } from '../model/entities/Barbearia'
import { Servico } from '../model/entities/Servico'
import { BusinessHours } from '../model/entities/HorarioFuncionamento'

/** Barbearia com os serviços e horários, para a vitrine do Início montar categorias e "aberta agora". */
export type BarbeariaComResumo = Barbearia & { services: Servico[]; hours: BusinessHours[] }

export interface IListarBarbeariasUseCase {
  executar(): Promise<Barbearia[]>
  executarComResumo(): Promise<BarbeariaComResumo[]>
  /** Todas as do dono, inclusive em análise ou recusadas (Minhas barbearias). */
  executarDoOwner(ownerId: string): Promise<Barbearia[]>
}
