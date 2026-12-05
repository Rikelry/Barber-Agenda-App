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
