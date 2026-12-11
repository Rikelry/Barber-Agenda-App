// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IAtualizarBarbeariaUseCase } from './IAtualizarBarbeariaUseCase'
import { AtualizarBarbeariaDTO } from '../infra/http/dtos/BarbeariaDTO'
import { Barbearia } from '../model/entities/Barbearia'
import { AppError } from '../infra/errors/AppError'

/**
 * RF033 — Atualização de dados da barbearia.
 * Apenas o owner que criou a barbearia pode editá-la (endpoints.md).
 */
export class AtualizarBarbeariaUseCase implements IAtualizarBarbeariaUseCase {
  constructor(private readonly barbeariaRepository: IBarbeariaRepository) {}

  async executar(id: string, ownerId: string, dados: AtualizarBarbeariaDTO): Promise<Barbearia> {
    const barbearia = await this.barbeariaRepository.buscarPorId(id)

    if (!barbearia) {
      throw new AppError('Barbearia não encontrada.', 404, 'BARBERSHOP_NOT_FOUND')
    }

    if (barbearia.ownerId !== ownerId) {
      throw new AppError('Você não tem permissão para acessar este recurso.', 403, 'FORBIDDEN')
    }

    if (barbearia.moderationStatus === 'banida') {
      throw new AppError('Esta barbearia foi banida e não pode mais ser editada.', 403, 'BARBERSHOP_BANNED')
    }

    const payload: Partial<Pick<Barbearia, 'name' | 'address' | 'phone' | 'avatarUrl'>> = {}

    if (dados.name !== undefined) payload.name = dados.name
    if (dados.address !== undefined) payload.address = dados.address
    if (dados.phone !== undefined) payload.phone = dados.phone
    if (dados.avatarUrl !== undefined) payload.avatarUrl = dados.avatarUrl

    if (Object.keys(payload).length === 0) {
      return barbearia
    }

    const atualizada = await this.barbeariaRepository.atualizar(id, payload)
    // Recusada e corrigida pelo dono: volta para a fila de análise (issue #30).
    if (barbearia.moderationStatus === 'rejeitada') {
      return this.barbeariaRepository.moderar(id, { status: 'pendente', reviewedBy: null, rejectionReason: null })
    }
    return atualizada
  }
}
