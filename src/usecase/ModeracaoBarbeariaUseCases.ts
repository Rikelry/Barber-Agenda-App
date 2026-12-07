// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { Barbearia } from '../model/entities/Barbearia'
import { IEmailService } from '../model/services/IEmailService'
import { AppError } from '../infra/errors/AppError'
import {
  BarbeariaEmAnalise,
  IListarBarbeariasEmAnaliseUseCase,
  IModerarBarbeariaUseCase,
  ModerarBarbeariaDTO,
  Visitante,
} from './IModeracaoBarbeariaUseCases'

/**
 * Moderação de barbearias (issue #30). Toda barbearia nova nasce "pendente": fica fora da busca,
 * do Início e dos agendamentos até um admin aprovar. O dono já pode configurar serviços,
 * horários e equipe enquanto isso (rascunho).
 */

export const ehAprovada = (barbearia: Barbearia) => (barbearia.moderationStatus ?? 'aprovada') === 'aprovada'

/** Aprovada: todo mundo vê. Pendente ou rejeitada: só o dono e o admin. */
export function podeVerBarbearia(barbearia: Barbearia, visitante: Visitante | null): boolean {
  if (ehAprovada(barbearia)) return true
  if (!visitante) return false
  return barbearia.ownerId === visitante.id || visitante.roles.includes('admin')
}

/** Agendar e listar horários livres só em barbearia aprovada. */
export async function garantirBarbeariaAprovada(barbearias: IBarbeariaRepository, barbershopId: string): Promise<void> {
  const barbearia = await barbearias.buscarPorId(barbershopId)
  if (!barbearia || !ehAprovada(barbearia)) {
    throw new AppError('Esta barbearia ainda não está recebendo agendamentos.', 409, 'BARBERSHOP_NOT_APPROVED')
  }
}

/** Avisa o suporte por e-mail; uma falha no envio não desfaz o cadastro. */
export async function avisarBarbeariaParaAnalise(
  barbearia: Barbearia,
  usuarios: IUsuarioRepository,
  email: IEmailService
): Promise<void> {
  try {
    const dono = await usuarios.buscarPorId(barbearia.ownerId)
    await email.enviarBarbeariaParaAnalise({
      barbershopId: barbearia.id,
      nome: barbearia.name,
      endereco: barbearia.address,
      telefone: barbearia.phone,
      avatarUrl: barbearia.avatarUrl ?? null,
      donoNome: dono?.name ?? 'desconhecido',
      donoEmail: dono?.email ?? 'desconhecido',
    })
  } catch (erro) {
    console.error('Falha ao avisar barbearia para análise:', erro)
  }
}

export class ListarBarbeariasEmAnaliseUseCase implements IListarBarbeariasEmAnaliseUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository
  ) {}

  async executar(): Promise<BarbeariaEmAnalise[]> {
    const pendentes = await this.barbearias.listarPorStatus('pendente')
    return Promise.all(
      pendentes.map(async (b) => {
        const dono = await this.usuarios.buscarPorId(b.ownerId)
        return { ...b, ownerName: dono?.name ?? '', ownerEmail: dono?.email ?? '' }
      })
    )
  }
}

export const MOTIVO_RECUSA_MAX = 300

export class ModerarBarbeariaUseCase implements IModerarBarbeariaUseCase {
  constructor(
    private readonly barbearias: IBarbeariaRepository,
    private readonly usuarios: IUsuarioRepository,
    private readonly email: IEmailService
  ) {}

  async executar(barbershopId: string, adminId: string, dados: ModerarBarbeariaDTO): Promise<Barbearia> {
    const barbearia = await this.barbearias.buscarPorId(barbershopId)
    if (!barbearia) throw new AppError('Barbearia não encontrada.', 404, 'BARBERSHOP_NOT_FOUND')
    if (barbearia.moderationStatus !== 'pendente') {
      throw new AppError('Esta barbearia já foi analisada.', 409, 'ALREADY_REVIEWED')
    }

    const aprovar = dados.decisao === 'aprovar'
    const motivo = dados.motivo?.trim() || null
    if (!aprovar && !motivo) {
      throw new AppError('Informe o motivo da recusa.', 400, 'REJECTION_REASON_REQUIRED')
    }

    const moderada = await this.barbearias.moderar(barbershopId, {
      status: aprovar ? 'aprovada' : 'rejeitada',
      reviewedBy: adminId,
      rejectionReason: aprovar ? null : motivo,
    })

    try {
      const dono = await this.usuarios.buscarPorId(barbearia.ownerId)
      if (dono) {
        await this.email.enviarResultadoModeracao({
          destinatario: dono.email,
          nomeBarbearia: barbearia.name,
          aprovada: aprovar,
          motivo: aprovar ? null : motivo,
        })
      }
    } catch (erro) {
      console.error('Falha ao avisar o dono sobre a moderação:', erro)
    }

    return moderada
  }
}
