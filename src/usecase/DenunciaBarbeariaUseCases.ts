// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IDenunciaBarbeariaRepository } from '../model/datasources/IDenunciaBarbeariaRepository'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { Barbearia, DIRETRIZES, StatusModeracao } from '../model/entities/Barbearia'
import { IEmailService } from '../model/services/IEmailService'
import { AppError } from '../infra/errors/AppError'
import { BarbeariaEmAnalise } from './IModeracaoBarbeariaUseCases'
import {
  AplicarSancaoDTO,
  DenunciaParaAdmin,
  DenunciarBarbeariaDTO,
  IAplicarSancaoUseCase,
  IDenunciarBarbeariaUseCase,
  IDescartarDenunciaUseCase,
  IListarBarbeariasSancionadasUseCase,
  IListarDenunciasUseCase,
} from './IDenunciaBarbeariaUseCases'

/**
 * Denúncia de barbearia (issue #47) e sanções do administrador. O cliente denuncia pelo detalhe
 * da barbearia; a denúncia fica numa fila do admin e vai por e-mail para o suporte. O admin dá
 * um aviso (a barbearia continua no app), bloqueia (sai do app até ser reativada) ou bane (sai
 * de vez e o dono não edita mais). Toda sanção fica no histórico e é avisada ao dono por e-mail.
 */

export const DESCRICAO_DENUNCIA_MAX = 300
export const MENSAGEM_SANCAO_MAX = 300

const naoEncontrada = () => new AppError('Barbearia não encontrada.', 404, 'BARBERSHOP_NOT_FOUND')

export class DenunciarBarbeariaUseCase implements IDenunciarBarbeariaUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly denuncias: IDenunciaBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository,
    private readonly email: IEmailService
  ) {}

  async executar(barbershopId: string, userId: string, dados: DenunciarBarbeariaDTO): Promise<void> {
    const barbearia = await this.barbearias.buscarPorId(barbershopId)
    // Quem não vê a barbearia (pendente, bloqueada...) também não denuncia.
    if (!barbearia || barbearia.moderationStatus !== 'aprovada') throw naoEncontrada()
    if (barbearia.ownerId === userId) {
      throw new AppError('Você não pode denunciar a sua própria barbearia.', 403, 'CANNOT_REPORT_OWN')
    }

    const descricao = dados.descricao?.trim() || null
    if (dados.motivo === 'outro' && !descricao) {
      throw new AppError('Conte o que aconteceu.', 400, 'REPORT_DESCRIPTION_REQUIRED')
    }
    if (descricao && descricao.length > DESCRICAO_DENUNCIA_MAX) {
      throw new AppError(`Relato com no máximo ${DESCRICAO_DENUNCIA_MAX} caracteres.`, 400, 'REPORT_DESCRIPTION_TOO_LONG')
    }
    if (await this.denuncias.existeAbertaDoUsuario(barbershopId, userId)) {
      throw new AppError('Você já denunciou esta barbearia. A equipe está analisando.', 409, 'ALREADY_REPORTED')
    }

    await this.denuncias.criar({ barbershopId, reporterId: userId, motivo: dados.motivo, descricao })

    // A denúncia já está na fila do admin: uma falha no e-mail não a desfaz.
    try {
      const [dono, denunciante] = await Promise.all([
        this.usuarios.buscarPorId(barbearia.ownerId),
        this.usuarios.buscarPorId(userId),
      ])
      await this.email.enviarDenunciaBarbearia({
        barbershopId: barbearia.id,
        nome: barbearia.name,
        avatarUrl: barbearia.avatarUrl ?? null,
        donoNome: dono?.name ?? 'desconhecido',
        donoEmail: dono?.email ?? 'desconhecido',
        denuncianteId: userId,
        denuncianteEmail: denunciante?.email ?? 'desconhecido',
        motivo: DIRETRIZES[dados.motivo],
        descricao,
      })
    } catch (erro) {
      console.error('Falha ao avisar o suporte sobre a denúncia:', erro)
    }
  }
}

export class ListarDenunciasUseCase implements IListarDenunciasUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly denuncias: IDenunciaBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository
  ) {}

  async executar(): Promise<DenunciaParaAdmin[]> {
    const abertas = await this.denuncias.listarAbertas()
    const itens = await Promise.all(
      abertas.map(async (d): Promise<DenunciaParaAdmin | null> => {
        const barbearia = await this.barbearias.buscarPorId(d.barbershopId)
        if (!barbearia) return null
        const [dono, denunciante, avisos] = await Promise.all([
          this.usuarios.buscarPorId(barbearia.ownerId),
          d.reporterId ? this.usuarios.buscarPorId(d.reporterId) : Promise.resolve(null),
          this.denuncias.contarAvisos(barbearia.id),
        ])
        return {
          id: d.id,
          motivo: d.motivo,
          descricao: d.descricao,
          createdAt: d.createdAt,
          barbearia,
          ownerName: dono?.name ?? '',
          ownerEmail: dono?.email ?? '',
          reporterEmail: denunciante?.email ?? '',
          avisosAnteriores: avisos,
        }
      })
    )
    return itens.filter((i): i is DenunciaParaAdmin => i !== null)
  }
}

export class DescartarDenunciaUseCase implements IDescartarDenunciaUseCase {
  constructor(private readonly denuncias: IDenunciaBarbeariaRepository) {}

  async executar(denunciaId: string, adminId: string): Promise<void> {
    const denuncia = await this.denuncias.buscarPorId(denunciaId)
    if (!denuncia) throw new AppError('Denúncia não encontrada.', 404, 'REPORT_NOT_FOUND')
    if (denuncia.status !== 'aberta') throw new AppError('Esta denúncia já foi analisada.', 409, 'ALREADY_REVIEWED')
    await this.denuncias.descartar(denunciaId, adminId)
  }
}

/** De que status cada ação pode partir. */
const PODE_PARTIR_DE: Record<AplicarSancaoDTO['acao'], StatusModeracao[]> = {
  aviso: ['pendente', 'aprovada', 'rejeitada', 'bloqueada'],
  bloqueio: ['pendente', 'aprovada', 'rejeitada'],
  banimento: ['pendente', 'aprovada', 'rejeitada', 'bloqueada'],
  reativacao: ['bloqueada', 'banida'],
}

export class AplicarSancaoUseCase implements IAplicarSancaoUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly denuncias: IDenunciaBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository,
    private readonly email: IEmailService
  ) {}

  async executar(barbershopId: string, adminId: string, dados: AplicarSancaoDTO): Promise<Barbearia> {
    const barbearia = await this.barbearias.buscarPorId(barbershopId)
    if (!barbearia) throw naoEncontrada()

    const status = barbearia.moderationStatus ?? 'aprovada'
    if (!PODE_PARTIR_DE[dados.acao].includes(status)) {
      throw new AppError('Esta ação não vale para a situação atual da barbearia.', 409, 'INVALID_SANCTION')
    }

    const reativar = dados.acao === 'reativacao'
    const diretriz = reativar ? null : dados.diretriz ?? null
    const mensagem = dados.mensagem?.trim() || null
    if (!reativar && !diretriz) throw new AppError('Escolha a diretriz violada.', 400, 'GUIDELINE_REQUIRED')
    if (!reativar && !mensagem) throw new AppError('Escreva a mensagem para o dono.', 400, 'MESSAGE_REQUIRED')
    if (mensagem && mensagem.length > MENSAGEM_SANCAO_MAX) {
      throw new AppError(`Mensagem com no máximo ${MENSAGEM_SANCAO_MAX} caracteres.`, 400, 'MESSAGE_TOO_LONG')
    }

    // O dono vê o motivo na Gestão: a diretriz e a mensagem do admin.
    const motivo = diretriz && mensagem ? `${DIRETRIZES[diretriz]}. ${mensagem}` : null
    let atualizada: Barbearia
    if (dados.acao === 'aviso') {
      atualizada = await this.barbearias.registrarAviso(barbershopId, {
        diretriz: diretriz!,
        mensagem: mensagem!,
        em: new Date().toISOString(),
      })
    } else {
      atualizada = await this.barbearias.moderar(barbershopId, {
        status: reativar ? 'aprovada' : dados.acao === 'bloqueio' ? 'bloqueada' : 'banida',
        reviewedBy: adminId,
        rejectionReason: motivo,
      })
    }

    await this.denuncias.registrarSancao({ barbershopId, adminId, acao: dados.acao, diretriz, mensagem })
    if (!reativar) await this.denuncias.resolverDaBarbearia(barbershopId, adminId)

    try {
      const dono = await this.usuarios.buscarPorId(barbearia.ownerId)
      if (dono) {
        await this.email.enviarSancao({
          destinatario: dono.email,
          nomeBarbearia: barbearia.name,
          acao: dados.acao,
          diretriz: diretriz ? DIRETRIZES[diretriz] : null,
          mensagem,
        })
      }
    } catch (erro) {
      console.error('Falha ao avisar o dono sobre a sanção:', erro)
    }

    return atualizada
  }
}

export class ListarBarbeariasSancionadasUseCase implements IListarBarbeariasSancionadasUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository
  ) {}

  async executar(): Promise<BarbeariaEmAnalise[]> {
    const [bloqueadas, banidas] = await Promise.all([
      this.barbearias.listarPorStatus('bloqueada'),
      this.barbearias.listarPorStatus('banida'),
    ])
    const todas = [...bloqueadas, ...banidas].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return Promise.all(
      todas.map(async (b) => {
        const dono = await this.usuarios.buscarPorId(b.ownerId)
        return { ...b, ownerName: dono?.name ?? '', ownerEmail: dono?.email ?? '' }
      })
    )
  }
}
