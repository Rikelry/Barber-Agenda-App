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

const diretriz = z.enum(['conteudo_improprio', 'nome_ofensivo', 'discurso_odio', 'assedio', 'fraude', 'outro'])

// Denúncia (issue #47): com o motivo "outro", o relato é obrigatório.
export const denunciarBarbeariaSchema = z
  .object({
    motivo: diretriz,
    descricao: z.string().trim().max(300, 'Relato com no máximo 300 caracteres.').optional().nullable(),
  })
  .refine((d) => d.motivo !== 'outro' || Boolean(d.descricao), {
    message: 'Conte o que aconteceu.',
    path: ['descricao'],
  })

// Sanção do admin: aviso, bloqueio e banimento pedem a diretriz e a mensagem ao dono.
export const aplicarSancaoSchema = z
  .object({
    acao: z.enum(['aviso', 'bloqueio', 'banimento', 'reativacao']),
    diretriz: diretriz.optional().nullable(),
    mensagem: z.string().trim().max(300, 'Mensagem com no máximo 300 caracteres.').optional().nullable(),
  })
  .refine((d) => d.acao === 'reativacao' || Boolean(d.diretriz), {
    message: 'Escolha a diretriz violada.',
    path: ['diretriz'],
  })
  .refine((d) => d.acao === 'reativacao' || Boolean(d.mensagem), {
    message: 'Escreva a mensagem para o dono.',
    path: ['mensagem'],
  })
