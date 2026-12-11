// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { ICriarBarbeariaUseCase } from './ICriarBarbeariaUseCase'
import { CriarBarbeariaDTO, BarbeariaResponseDTO } from '../infra/http/dtos/BarbeariaDTO'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { IEmailService } from '../model/services/IEmailService'
import { avisarBarbeariaParaAnalise } from './ModeracaoBarbeariaUseCases'
import { AppError } from '../infra/errors/AppError'

/**
 * RF031 — Criação de barbearia.
 * Um owner pode ter mais de uma barbearia (barbershops.md) — diferente
 * do profissional, que pertence a uma única barbearia no MVP. Por isso
 * não há checagem de "já possui barbearia" aqui.
 *
 * Issue #30: a barbearia nasce "pendente" (padrão do banco) e o suporte é avisado por e-mail.
 * O usuário já vira owner para configurar serviços, horários e equipe enquanto espera.
 *
 * Issue #47: quem teve uma barbearia banida não cadastra outra.
 */
export class CriarBarbeariaUseCase implements ICriarBarbeariaUseCase {
  constructor(
    private readonly barbeariaRepository: IBarbeariaRepository,
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly emailService: IEmailService
  ) {}

  async executar(dados: CriarBarbeariaDTO): Promise<BarbeariaResponseDTO> {
    const minhas = await this.barbeariaRepository.listarPorOwnerId(dados.ownerId)
    if (minhas.some((b) => b.moderationStatus === 'banida')) {
      throw new AppError(
        'Você teve uma barbearia banida por violar as diretrizes e não pode cadastrar outra.',
        403,
        'OWNER_BANNED'
      )
    }

    const barbeariaCriada = await this.barbeariaRepository.criar({
      name: dados.name,
      address: dados.address,
      phone: dados.phone,
      ownerId: dados.ownerId,
      avatarUrl: dados.avatarUrl ?? null,
    })

    // RF031: Promove usuário a owner
    await this.usuarioRepository.atualizar(dados.ownerId, { role: 'owner' })

    await avisarBarbeariaParaAnalise(barbeariaCriada, this.usuarioRepository, this.emailService)

    return barbeariaCriada
  }
}
