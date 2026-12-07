// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IServicoRepository } from '../model/datasources/IServicoRepository'
import { IBusinessHoursRepository } from '../model/datasources/IBusinessHoursRepository'
import { BarbeariaComResumo, IListarBarbeariasUseCase } from './IListarBarbeariasUseCase'
import { Barbearia } from '../model/entities/Barbearia'

export class ListarBarbeariasUseCase implements IListarBarbeariasUseCase {
  constructor(
    private readonly barbeariaRepository: IBarbeariaRepository,
    private readonly servicoRepository: IServicoRepository,
    private readonly businessHoursRepository: IBusinessHoursRepository
  ) {}

  async executar(): Promise<Barbearia[]> {
    return this.barbeariaRepository.listar()
  }

  /**
   * Todas as barbearias já com serviços e horários: 3 consultas no total, em vez de 1 + 2 por
   * barbearia (o Início chamava serviços e horários de cada uma).
   */
  async executarComResumo(): Promise<BarbeariaComResumo[]> {
    const barbearias = await this.barbeariaRepository.listar()
    const ids = barbearias.map((b) => b.id)
    const [servicos, horarios] = await Promise.all([
      this.servicoRepository.listarPorBarbershopIds(ids),
      this.businessHoursRepository.listarPorBarbeariaIds(ids),
    ])
    return barbearias.map((b) => ({
      ...b,
      services: servicos.filter((s) => s.barbershopId === b.id),
      hours: horarios.filter((h) => h.barbershopId === b.id),
    }))
  }

  async executarDoOwner(ownerId: string): Promise<Barbearia[]> {
    return this.barbeariaRepository.listarPorOwnerId(ownerId)
  }
}
