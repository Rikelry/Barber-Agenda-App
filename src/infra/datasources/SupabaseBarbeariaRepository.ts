// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { supabase } from '../database/supabase'
import { AvisoBarbearia, Barbearia, StatusModeracao } from '../../model/entities/Barbearia'
import { DecisaoModeracao, IBarbeariaRepository } from '../../model/datasources/IBarbeariaRepository'

function mapRowParaBarbearia(row: any): Barbearia {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    ownerId: row.owner_id,
    avatarUrl: row.avatar_url ?? null,
    moderationStatus: row.moderation_status ?? 'aprovada',
    reviewedAt: row.reviewed_at ?? null,
    rejectionReason: row.rejection_reason ?? null,
    lastWarning: row.last_warned_at
      ? { diretriz: row.last_warning_guideline, mensagem: row.last_warning_message ?? '', em: row.last_warned_at }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class SupabaseBarbeariaRepository implements IBarbeariaRepository {
  async criar(dados: Omit<Barbearia, 'id' | 'createdAt' | 'updatedAt'>): Promise<Barbearia> {
    const { data, error } = await supabase
      .from('barbershops')
      .insert({
        name: dados.name,
        address: dados.address,
        phone: dados.phone,
        owner_id: dados.ownerId,
        avatar_url: dados.avatarUrl ?? null,
      })
      .select('*')
      .single()

    if (error) throw new Error(`Erro ao criar barbearia: ${error.message}`)
    return mapRowParaBarbearia(data)
  }

  async buscarPorOwnerId(ownerId: string): Promise<Barbearia | null> {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .eq('owner_id', ownerId)
      .is('deleted_at', null)
      .maybeSingle()

    if (error) throw new Error(`Erro ao buscar barbearia por ownerId: ${error.message}`)
    return data ? mapRowParaBarbearia(data) : null
  }

  async existePorOwnerId(ownerId: string): Promise<boolean> {
    const { count, error } = await supabase
      .from('barbershops')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', ownerId)
      .is('deleted_at', null)

    if (error) throw new Error(`Erro ao checar barbearias do owner: ${error.message}`)
    return (count ?? 0) > 0
  }

  async listar(): Promise<Barbearia[]> {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .is('deleted_at', null)
      .eq('moderation_status', 'aprovada')
      .order('created_at', { ascending: false })

    if (error) throw new Error(`Erro ao listar barbearias: ${error.message}`)
    return (data ?? []).map(mapRowParaBarbearia)
  }

  async listarPorOwnerId(ownerId: string): Promise<Barbearia[]> {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .eq('owner_id', ownerId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (error) throw new Error(`Erro ao listar barbearias do owner: ${error.message}`)
    return (data ?? []).map(mapRowParaBarbearia)
  }

  async listarPorStatus(status: StatusModeracao): Promise<Barbearia[]> {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .eq('moderation_status', status)
      .is('deleted_at', null)
      .order('created_at', { ascending: true })

    if (error) throw new Error(`Erro ao listar barbearias por status: ${error.message}`)
    return (data ?? []).map(mapRowParaBarbearia)
  }

  async moderar(id: string, decisao: DecisaoModeracao): Promise<Barbearia> {
    const agora = new Date().toISOString()
    const { data, error } = await supabase
      .from('barbershops')
      .update({
        moderation_status: decisao.status,
        reviewed_by: decisao.reviewedBy,
        reviewed_at: decisao.reviewedBy ? agora : null,
        rejection_reason: decisao.rejectionReason,
        updated_at: agora,
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw new Error(`Erro ao moderar barbearia: ${error.message}`)
    return mapRowParaBarbearia(data)
  }

  async registrarAviso(id: string, aviso: AvisoBarbearia): Promise<Barbearia> {
    const { data, error } = await supabase
      .from('barbershops')
      .update({
        last_warning_guideline: aviso.diretriz,
        last_warning_message: aviso.mensagem,
        last_warned_at: aviso.em,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw new Error(`Erro ao registrar aviso da barbearia: ${error.message}`)
    return mapRowParaBarbearia(data)
  }

  async buscarPorId(id: string): Promise<Barbearia | null> {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) throw new Error(`Erro ao buscar barbearia por id: ${error.message}`)
    return data ? mapRowParaBarbearia(data) : null
  }

  async atualizar(
    id: string,
    dados: Partial<Pick<Barbearia, 'name' | 'address' | 'phone' | 'avatarUrl'>>
  ): Promise<Barbearia> {
    const payload: Record<string, any> = { updated_at: new Date().toISOString() }
    if (dados.name !== undefined) payload.name = dados.name
    if (dados.address !== undefined) payload.address = dados.address
    if (dados.phone !== undefined) payload.phone = dados.phone
    if (dados.avatarUrl !== undefined) payload.avatar_url = dados.avatarUrl

    const { data, error } = await supabase
      .from('barbershops')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw new Error(`Erro ao atualizar barbearia: ${error.message}`)
    return mapRowParaBarbearia(data)
  }
}
