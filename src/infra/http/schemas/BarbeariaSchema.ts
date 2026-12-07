// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { z } from 'zod'

export const criarBarbeariaSchema = z.object({
  name: z.string().trim().min(3, 'Nome da barbearia deve ter pelo menos 3 caracteres').max(20, 'Nome da barbearia deve ter no máximo 20 caracteres'),
  address: z.string().min(5, 'Endereço deve ter pelo menos 5 caracteres'),
  phone: z.string().min(10, 'Telefone inválido'),
  avatarUrl: z.string().optional().nullable(),
})

export const atualizarBarbeariaSchema = z.object({
  name: z.string().trim().min(3, 'Nome da barbearia deve ter pelo menos 3 caracteres').max(20, 'Nome da barbearia deve ter no máximo 20 caracteres').optional(),
  address: z.string().min(5, 'Endereço deve ter pelo menos 5 caracteres').optional(),
  phone: z.string().min(10, 'Telefone inválido').optional(),
  avatarUrl: z.string().optional().nullable(),
})

// Moderação (issue #30): recusar exige motivo, que o dono vê no app e por e-mail.
export const moderarBarbeariaSchema = z
  .object({
    decisao: z.enum(['aprovar', 'rejeitar']),
    motivo: z.string().trim().max(300, 'Motivo com no máximo 300 caracteres.').optional().nullable(),
  })
  .refine((d) => d.decisao === 'aprovar' || Boolean(d.motivo), {
    message: 'Informe o motivo da recusa.',
    path: ['motivo'],
  })
