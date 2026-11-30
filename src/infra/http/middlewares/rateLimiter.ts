// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import rateLimit from 'express-rate-limit'

/**
 * Limites por aparelho (IP). Os padrões valem em produção; para testar no celular durante o
 * desenvolvimento, dá para folgar com RATE_LIMIT_AUTH_MAX e RATE_LIMIT_API_MAX no ambiente.
 */
const limite = (variavel: string, padrao: number) => {
  const valor = Number(process.env[variavel])
  return Number.isInteger(valor) && valor > 0 ? valor : padrao
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limite('RATE_LIMIT_AUTH_MAX', 10),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Muitas tentativas. Tente novamente em 15 minutos.'
  },
  standardHeaders: true,
  legacyHeaders: false,
})

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: limite('RATE_LIMIT_API_MAX', 100),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Limite de requisições atingido.'
  },
  standardHeaders: true,
  legacyHeaders: false,
})