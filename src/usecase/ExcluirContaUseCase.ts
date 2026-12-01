// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IExcluirContaUseCase } from './IExcluirContaUseCase'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { AppError } from '../infra/errors/AppError'

export class ExcluirContaUseCase implements IExcluirContaUseCase {
  constructor(private usuarioRepository: IUsuarioRepository) {}

  async execute(id: string): Promise<void> {
    const usuario = await this.usuarioRepository.buscarPorId(id)
    if (!usuario) {
      throw new AppError('Usuário não encontrado', 404, 'USER_NOT_FOUND'
)
    }

    // Anonimiza a conta e cancela os horários futuros dela; se for dona, a barbearia sai da
    // busca junto. O histórico passado fica, sem dados pessoais (ver o repositório).
    try {
      await this.usuarioRepository.deletar(id)
    } catch {
      throw new AppError('Não foi possível excluir sua conta agora. Tente de novo.', 500, 'ACCOUNT_DELETE_FAILED')
    }
  }
}
