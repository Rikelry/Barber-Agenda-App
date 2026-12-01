// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IAgendamentoRepository } from '../model/datasources/IAgendamentoRepository'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { IServicoRepository } from '../model/datasources/IServicoRepository'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { AgendamentoResponseDTO } from '../infra/http/dtos/AgendamentoDTO'
import { propostaDe } from '../model/entities/Agendamento'

export class ListarAgendamentosClienteUseCase {
  constructor(
    private readonly agendamentoRepository: IAgendamentoRepository,
    private readonly profissionalRepository: IProfissionalRepository,
    private readonly servicoRepository: IServicoRepository,
    private readonly usuarioRepository: IUsuarioRepository
  ) {}

  async executar(clientId: string): Promise<AgendamentoResponseDTO[]> {
    const agendamentos = await this.agendamentoRepository.listarPorCliente(clientId)

    // Cada profissional, serviço e nome é buscado uma vez só (o cliente costuma repetir barbeiro e
    // serviço) e profissional e serviço saem em paralelo: menos idas ao banco por agendamento.
    const profissionais = new Map<string, ReturnType<IProfissionalRepository['buscarPorIdGlobal']>>()
    const servicos = new Map<string, ReturnType<IServicoRepository['buscarPorId']>>()
    const nomes = new Map<string, Promise<string>>()
    const profissionalDe = (id: string) => {
      if (!profissionais.has(id)) profissionais.set(id, this.profissionalRepository.buscarPorIdGlobal(id))
      return profissionais.get(id)!
    }
    const servicoDe = (id: string, barbershopId: string) => {
      const chave = `${barbershopId}:${id}`
      if (!servicos.has(chave)) servicos.set(chave, this.servicoRepository.buscarPorId(id, barbershopId))
      return servicos.get(chave)!
    }
    const nomeDe = (userId: string) => {
      if (!nomes.has(userId)) nomes.set(userId, this.usuarioRepository.buscarPorId(userId).then((u) => u?.name ?? ''))
      return nomes.get(userId)!
    }

    const agendamentosFormatados = await Promise.all(
        agendamentos.map(async (agendamento) => {
            const [profissional, servico] = await Promise.all([
              profissionalDe(agendamento.professionalId),
              servicoDe(agendamento.serviceId, agendamento.barbershopId),
            ])
            const nomeProfissional = profissional ? await nomeDe(profissional.userId) : ''

            return {
                id: agendamento.id,
              barbershopId: agendamento.barbershopId,
                status: agendamento.status,
                professional: { id: profissional?.id ?? '', name: nomeProfissional },
                service: { id: servico?.id ?? '', name: servico?.name ?? '', duration: servico?.durationMinutes ?? 0 },
                date: agendamento.date,
                startTime: agendamento.startTime.slice(0, 5),
                endTime: agendamento.endTime.slice(0, 5),
                rejectionReason: agendamento.rejectionReason ?? null,
                proposal: propostaDe(agendamento),
                createdAt: agendamento.createdAt,
            }
        })
    )

    return agendamentosFormatados
  }
}
