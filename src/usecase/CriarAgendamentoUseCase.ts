// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IAgendamentoRepository } from '../model/datasources/IAgendamentoRepository'
import { ICriarAgendamentoUseCase } from './ICriarAgendamentoUseCase'
import { CriarAgendamentoDTO, AgendamentoResponseDTO } from '../infra/http/dtos/AgendamentoDTO'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { IServicoRepository } from '../model/datasources/IServicoRepository'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { IBusinessHoursRepository } from '../model/datasources/IBusinessHoursRepository'
import { IVerificarBloqueioUseCase } from './IVerificarBloqueioUseCase'
import { INotificationService } from '../model/services/INotificationService'
import { AppError } from '../infra/errors/AppError'
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { garantirBarbeariaAprovada } from './ModeracaoBarbeariaUseCases'
import { somarMinutos, dataNoPassado, diaDaSemana, instanteDaAgenda } from '../infra/utils/dateUtils'

/**
 * RF006 — Agendamento de horário + RF007 — Validação de disponibilidade.
 *
 * Cliente escolhe profissional + serviço + data + horário; o backend
 * calcula o horário final a partir da duração do serviço (RF016) e
 * valida disponibilidade em três frentes antes de criar o agendamento
 * (agendamentos.md):
 *   1. Horário de funcionamento da barbearia (RF020)
 *   2. Conflito com outro agendamento ativo do mesmo profissional
 *   3. Indisponibilidade registrada do profissional (RF024/RF025)
 */
export class CriarAgendamentoUseCase implements ICriarAgendamentoUseCase {
  constructor(
    private readonly agendamentoRepository: IAgendamentoRepository,
    private readonly profissionalRepository: IProfissionalRepository,
    private readonly servicoRepository: IServicoRepository,
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly businessHoursRepository: IBusinessHoursRepository,
    private readonly verificarBloqueioUseCase: IVerificarBloqueioUseCase,
    private readonly notificationService: INotificationService,
    private readonly barbeariaRepository: IBarbeariaRepository
  ) {}

  async executar(dados: CriarAgendamentoDTO): Promise<AgendamentoResponseDTO> {
    if (dataNoPassado(dados.date)) {
      throw new AppError('Data ou horário inválido.', 400, 'INVALID_DATE')
    }

    const profissional = await this.profissionalRepository.buscarPorIdGlobal(dados.professionalId)

    if (!profissional || profissional.deletedAt) {
      throw new AppError('Profissional não encontrado.', 404, 'PROFESSIONAL_NOT_FOUND')
    }

    // Barbearia em análise ou recusada não recebe agendamentos (issue #30).
    await garantirBarbeariaAprovada(this.barbeariaRepository, profissional.barbershopId)

    if (profissional.userId === dados.clientId) {
      throw new AppError('Você não pode agendar um horário com você mesmo.', 400, 'SELF_BOOKING_NOT_ALLOWED')
    }

    const servico = await this.servicoRepository.buscarPorId(dados.serviceId, profissional.barbershopId)

    if (!servico) {
      throw new AppError('Serviço não encontrado.', 404, 'SERVICE_NOT_FOUND')
    }

    const endTime = somarMinutos(dados.time, servico.durationMinutes)

    // 1. Horário de funcionamento (RF020)
    const horarios = await this.businessHoursRepository.listarPorBarbeariaId(profissional.barbershopId)
    const horarioDoDia = horarios.find((h) => h.dayOfWeek === diaDaSemana(dados.date))

    const dentroDoHorario =
      horarioDoDia &&
      dados.time >= horarioDoDia.openTime.slice(0, 5) &&
      endTime <= horarioDoDia.closeTime.slice(0, 5)

    if (!dentroDoHorario) {
      throw new AppError('Horário indisponível para este profissional.', 409, 'SCHEDULE_CONFLICT')
    }

    // 2. Conflito com outro agendamento ativo
    const temConflitoDeAgendamento = await this.agendamentoRepository.existeConflito(
      dados.professionalId,
      dados.date,
      dados.time,
      endTime
    )

    if (temConflitoDeAgendamento) {
      throw new AppError('Horário indisponível para este profissional.', 409, 'SCHEDULE_CONFLICT')
    }

    // 3. Indisponibilidade registrada do profissional (RF025)
    const estaIndisponivel = await this.verificarBloqueioUseCase.executar(
      dados.professionalId,
      instanteDaAgenda(dados.date, dados.time),
      instanteDaAgenda(dados.date, endTime)
    )

    if (estaIndisponivel) {
      throw new AppError('Profissional indisponível neste período.', 409, 'PROFESSIONAL_UNAVAILABLE')
    }

    const agendamentoCriado = await this.agendamentoRepository.criar({
      clientId: dados.clientId,
      professionalId: dados.professionalId,
      serviceId: dados.serviceId,
      barbershopId: profissional.barbershopId,
      date: dados.date,
      startTime: dados.time,
      endTime,
      // Nasce pendente: o profissional ou o dono aprova ou recusa (o horário já fica reservado).
      status: 'pendente',
    })

    const usuarioProfissional = await this.usuarioRepository.buscarPorId(profissional.userId)

    // RF012 — notifica o cliente por e-mail. Melhor esforço: falha no
    // envio não pode derrubar a criação do agendamento, já persistido.
    try {
      const cliente = await this.usuarioRepository.buscarPorId(dados.clientId)
      if (cliente) {
        await this.notificationService.notificarAgendamentoCriado({
          clienteEmail: cliente.email,
          clienteNome: cliente.name,
          profissionalNome: usuarioProfissional?.name ?? '',
          servicoNome: servico.name,
          date: agendamentoCriado.date,
          startTime: agendamentoCriado.startTime.slice(0, 5),
        })
      }
    } catch (err) {
      console.error('Falha ao enviar notificação de agendamento:', err)
    }

    return {
      id: agendamentoCriado.id,
      barbershopId: agendamentoCriado.barbershopId,
      status: agendamentoCriado.status,
      professional: { id: profissional.id, name: usuarioProfissional?.name ?? '' },
      service: { id: servico.id, name: servico.name, duration: servico.durationMinutes },
      date: agendamentoCriado.date,
      // Postgres retorna TIME como HH:MM:SS — normaliza pro contrato HH:mm
      // documentado (request-response-examples.md).
      startTime: agendamentoCriado.startTime.slice(0, 5),
      endTime: agendamentoCriado.endTime.slice(0, 5),
      createdAt: agendamentoCriado.createdAt,
    }
  }
}
