// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Diretriz } from '../entities/Barbearia'

export type StatusDenuncia = 'aberta' | 'resolvida' | 'descartada'
export type AcaoSancao = 'aviso' | 'bloqueio' | 'banimento' | 'reativacao'

/** Denúncia de barbearia feita por um cliente (issue #47). */
export interface DenunciaBarbearia {
  id: string
  barbershopId: string
  reporterId: string | null
  motivo: Diretriz
  descricao: string | null
  status: StatusDenuncia
  createdAt: string
}

export interface SancaoBarbearia {
  barbershopId: string
  adminId: string
  acao: AcaoSancao
  diretriz: Diretriz | null
  mensagem: string | null
}

/** Denúncias e histórico de sanções das barbearias. */
export interface IDenunciaBarbeariaRepository {
  criar(dados: Pick<DenunciaBarbearia, 'barbershopId' | 'reporterId' | 'motivo' | 'descricao'>): Promise<DenunciaBarbearia>
  buscarPorId(id: string): Promise<DenunciaBarbearia | null>
  /** Evita que a mesma pessoa denuncie de novo enquanto a anterior está aberta. */
  existeAbertaDoUsuario(barbershopId: string, reporterId: string): Promise<boolean>
  /** Fila do admin, da mais antiga para a mais nova. */
  listarAbertas(): Promise<DenunciaBarbearia[]>
  descartar(id: string, adminId: string): Promise<void>
  /** Sanção aplicada: as denúncias abertas da barbearia viram resolvidas. */
  resolverDaBarbearia(barbershopId: string, adminId: string): Promise<void>
  registrarSancao(sancao: SancaoBarbearia): Promise<void>
  contarAvisos(barbershopId: string): Promise<number>
}
