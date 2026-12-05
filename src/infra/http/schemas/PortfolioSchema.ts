// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { z } from 'zod'

export const denunciarFotoSchema = z.object({
  motivo: z.string().max(300, 'Motivo com no máximo 300 caracteres.').optional().nullable(),
})

export const adicionarFotoSchema = z.object({
  imageUrl: z.string().url('Envie a foto antes de publicar.'),
  caption: z.string().max(120, 'Legenda com no máximo 120 caracteres.').optional().nullable(),
  serviceId: z.string().uuid().optional().nullable(),
  featured: z.boolean().optional(),
  clientConsent: z.boolean(),
})
