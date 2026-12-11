// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { supabase } from '../database/supabase'
import {
  DenunciaBarbearia,
  IDenunciaBarbeariaRepository,
  SancaoBarbearia,
} from '../../model/datasources/IDenunciaBarbeariaRepository'

function mapRow(row: any): DenunciaBarbearia {
  return {
    id: row.id,
    barbershopId: row.barbershop_id,
    reporterId: row.reporter_id ?? null,
    motivo: row.reason,
    descricao: row.description ?? null,
    status: row.status,
    createdAt: row.created_at,
  }
}

export class SupabaseDenunciaBarbeariaRepository implements IDenunciaBarbeariaRepository {
  async criar(dados: Pick<DenunciaBarbearia, 'barbershopId' | 'reporterId' | 'motivo' | 'descricao'>): Promise<DenunciaBarbearia> {
    const { data, error } = await supabase
      .from('barbershop_reports')
      .insert({
        barbershop_id: dados.barbershopId,
        reporter_id: dados.reporterId,
        reason: dados.motivo,
        description: dados.descricao,
      })
      .select('*')
      .single()

    if (error) throw new Error(`Erro ao registrar denúncia: ${error.message}`)
    return mapRow(data)
  }

  async buscarPorId(id: string): Promise<DenunciaBarbearia | null> {
    const { data, error } = await supabase.from('barbershop_reports').select('*').eq('id', id).maybeSingle()

    if (error) throw new Error(`Erro ao buscar denúncia: ${error.message}`)
    return data ? mapRow(data) : null
  }

  async existeAbertaDoUsuario(barbershopId: string, reporterId: string): Promise<boolean> {
    const { count, error } = await supabase
      .from('barbershop_reports')
      .select('id', { count: 'exact', head: true })
      .eq('barbershop_id', barbershopId)
      .eq('reporter_id', reporterId)
      .eq('status', 'aberta')

    if (error) throw new Error(`Erro ao checar denúncias do usuário: ${error.message}`)
    return (count ?? 0) > 0
  }

  async listarAbertas(): Promise<DenunciaBarbearia[]> {
    const { data, error } = await supabase
      .from('barbershop_reports')
      .select('*')
      .eq('status', 'aberta')
      .order('created_at', { ascending: true })

    if (error) throw new Error(`Erro ao listar denúncias: ${error.message}`)
    return (data ?? []).map(mapRow)
  }

  async descartar(id: string, adminId: string): Promise<void> {
    const { error } = await supabase
      .from('barbershop_reports')
      .update({ status: 'descartada', resolved_by: adminId, resolved_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw new Error(`Erro ao descartar denúncia: ${error.message}`)
  }

  async resolverDaBarbearia(barbershopId: string, adminId: string): Promise<void> {
    const { error } = await supabase
      .from('barbershop_reports')
      .update({ status: 'resolvida', resolved_by: adminId, resolved_at: new Date().toISOString() })
      .eq('barbershop_id', barbershopId)
      .eq('status', 'aberta')

    if (error) throw new Error(`Erro ao resolver denúncias: ${error.message}`)
  }

  async registrarSancao(s: SancaoBarbearia): Promise<void> {
    const { error } = await supabase.from('barbershop_sanctions').insert({
      barbershop_id: s.barbershopId,
      admin_id: s.adminId,
      action: s.acao,
      guideline: s.diretriz,
      message: s.mensagem,
    })

    if (error) throw new Error(`Erro ao registrar sanção: ${error.message}`)
  }

  async contarAvisos(barbershopId: string): Promise<number> {
    const { count, error } = await supabase
      .from('barbershop_sanctions')
      .select('id', { count: 'exact', head: true })
      .eq('barbershop_id', barbershopId)
      .eq('action', 'aviso')

    if (error) throw new Error(`Erro ao contar avisos: ${error.message}`)
    return count ?? 0
  }
}
