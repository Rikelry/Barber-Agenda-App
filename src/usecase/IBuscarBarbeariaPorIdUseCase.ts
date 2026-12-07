// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Barbearia } from '../model/entities/Barbearia'
import { Visitante } from './IModeracaoBarbeariaUseCases'

export interface IBuscarBarbeariaPorIdUseCase {
  /** Barbearia não aprovada: 404 para quem não é o dono nem admin. */
  executar(id: string, visitante?: Visitante | null): Promise<Barbearia>
}
