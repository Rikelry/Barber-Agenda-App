// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IAgendamentoRepository } from '../model/datasources/IAgendamentoRepository'
import { IListarHorariosDisponiveisUseCase } from './IListarHorariosDisponiveisUseCase'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { IServicoRepository } from '../model/datasources/IServicoRepository'
import { IBusinessHoursRepository } from '../model/datasources/IBusinessHoursRepository'
import { IIndisponibilidadeRepository } from '../model/datasources/IIndisponibilidadeRepository'
import { IIndisponibilidadeRecorrenteRepository } from '../model/datasources/IIndisponibilidadeRecorrenteRepository'
import { AppError } from '../infra/errors/AppError'
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { garantirBarbeariaAprovada } from './ModeracaoBarbeariaUseCases'
import { agoraNaAgenda, dataNoPassado, diaDaSemana, hhmmParaMinutos, instanteDaAgenda, minutosParaHHmm } from '../infra/utils/dateUtils'

/**
 * RF022 — Cálculo de horários livres.
 *
 * Gera candidatos entre o horário de funcionamento do dia, em incrementos
 * da duração do serviço, descartando os que colidem com um agendamento
 * ativo ou com uma indisponibilidade do profissional — mesmas três regras
 * de disponibilidade já aplicadas em CriarAgendamentoUseCase (RF007), só
 * que aqui listando em vez de validar um único horário escolhido.
 */
export class ListarHorariosDisponiveisUseCase implements IListarHorariosDisponiveisUseCase {
  constructor(
    private readonly profissionalRepository: IProfissionalRepository,
    private readonly servicoRepository: IServicoRepository,
    private readonly businessHoursRepository: IBusinessHoursRepository,
    private readonly agendamentoRepository: IAgendamentoRepository,
    private readonly indisponibilidadeRepository: IIndisponibilidadeRepository,
    private readonly indisponibilidadeRecorrenteRepository: IIndisponibilidadeRecorrenteRepository,
    private readonly barbeariaRepository: IBarbeariaRepository
  ) {}

  async executar(barbershopId: string, professionalId: string, date: string, serviceId: string): Promise<string[]> {
    if (dataNoPassado(date)) {
      throw new AppError('Data ou horário inválido.', 400, 'INVALID_DATE')
    }

    const profissional = await this.profissionalRepository.buscarPorIdGlobal(professionalId)

    if (!profissional || profissional.deletedAt || profissional.barbershopId !== barbershopId) {
      throw new AppError('Profissional não encontrado.', 404, 'PROFESSIONAL_NOT_FOUND')
    }

    // Barbearia em análise ou recusada não mostra horários livres (issue #30).
    await garantirBarbeariaAprovada(this.barbeariaRepository, barbershopId)

    const servico = await this.servicoRepository.buscarPorId(serviceId, barbershopId)

    if (!servico) {
      throw new AppError('Serviço não encontrado.', 404, 'SERVICE_NOT_FOUND')
    }

    const horarios = await this.businessHoursRepository.listarPorBarbeariaId(barbershopId)
    const horarioDoDia = horarios.find((h) => h.dayOfWeek === diaDaSemana(date))

    if (!horarioDoDia) {
      return []
    }

    const abreMin = hhmmParaMinutos(horarioDoDia.openTime.slice(0, 5))
    const fechaMin = hhmmParaMinutos(horarioDoDia.closeTime.slice(0, 5))
    const duracao = servico.durationMinutes

    const agendamentosDoDia = await this.agendamentoRepository.listarPorProfissionalEData(professionalId, date)
    const indisponibilidades = await this.indisponibilidadeRepository.listarPorProfissional(professionalId)
    const todasRecorrentes = await this.indisponibilidadeRecorrenteRepository.listarPorProfissional(professionalId)
    const indisponibilidadesRecorrentesDoDia = todasRecorrentes.filter((i) => i.dayOfWeek === diaDaSemana(date))

    const agora = agoraNaAgenda()
    const hoje = date === agora.date
    const agoraMin = agora.minutos

    const slots: string[] = []

    for (let inicioMin = abreMin; inicioMin + duracao <= fechaMin; inicioMin += duracao) {
      if (hoje && inicioMin <= agoraMin) continue

      const fimMin = inicioMin + duracao
      const inicioStr = minutosParaHHmm(inicioMin)
      const fimStr = minutosParaHHmm(fimMin)

      const conflitaAgendamento = agendamentosDoDia.some(
        (a) => inicioStr < a.endTime.slice(0, 5) && fimStr > a.startTime.slice(0, 5)
      )
      if (conflitaAgendamento) continue

      const inicioISO = instanteDaAgenda(date, inicioStr)
      const fimISO = instanteDaAgenda(date, fimStr)
      const conflitaIndisponibilidade = indisponibilidades.some(
        (i) => new Date(i.startsAt) < new Date(fimISO) && new Date(i.endsAt) > new Date(inicioISO)
      )
      if (conflitaIndisponibilidade) continue

      const conflitaIndisponibilidadeRecorrente = indisponibilidadesRecorrentesDoDia.some(
        (i) => inicioStr < i.endTime.slice(0, 5) && fimStr > i.startTime.slice(0, 5)
      )
      if (conflitaIndisponibilidadeRecorrente) continue

      slots.push(inicioStr)
    }

    return slots
  }
}
