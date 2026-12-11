// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { AvisoBarbearia, Barbearia, StatusModeracao } from '../entities/Barbearia'

export type DecisaoModeracao = {
  status: StatusModeracao
  /** Admin que decidiu; null quando o dono reenvia para análise. */
  reviewedBy: string | null
  rejectionReason: string | null
}

export interface IBarbeariaRepository {
  criar(data: Omit<Barbearia, 'id' | 'createdAt' | 'updatedAt'>): Promise<Barbearia>
  buscarPorOwnerId(ownerId: string): Promise<Barbearia | null>
  existePorOwnerId(ownerId: string): Promise<boolean>
  /** Só as aprovadas: listagem pública (Início, busca). */
  listar(): Promise<Barbearia[]>
  /** Todas as do dono, em qualquer status (Minhas barbearias). */
  listarPorOwnerId(ownerId: string): Promise<Barbearia[]>
  /** Fila de moderação do admin (e as bloqueadas e banidas). */
  listarPorStatus(status: StatusModeracao): Promise<Barbearia[]>
  moderar(id: string, decisao: DecisaoModeracao): Promise<Barbearia>
  /** Guarda o último aviso, que o dono vê na Gestão. */
  registrarAviso(id: string, aviso: AvisoBarbearia): Promise<Barbearia>
  buscarPorId(id: string): Promise<Barbearia | null>
  atualizar(id: string, dados: Partial<Pick<Barbearia, 'name' | 'address' | 'phone'>>): Promise<Barbearia>
}
