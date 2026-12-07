// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IBuscarBarbeariaPorIdUseCase } from './IBuscarBarbeariaPorIdUseCase'
import { Barbearia } from '../model/entities/Barbearia'
import { AppError } from '../infra/errors/AppError'
import { Visitante } from './IModeracaoBarbeariaUseCases'
import { podeVerBarbearia } from './ModeracaoBarbeariaUseCases'

export class BuscarBarbeariaPorIdUseCase implements IBuscarBarbeariaPorIdUseCase {
  constructor(private readonly barbeariaRepository: IBarbeariaRepository) {}

  async executar(id: string, visitante: Visitante | null = null): Promise<Barbearia> {
    const barbearia = await this.barbeariaRepository.buscarPorId(id)

    if (!barbearia || !podeVerBarbearia(barbearia, visitante)) {
      throw new AppError('Barbearia não encontrada.', 404, 'BARBERSHOP_NOT_FOUND')
    }

    return barbearia
  }
}
