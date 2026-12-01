// @servidor — entrada do servidor Express na Vercel (precisa ficar na raiz com este nome). A
// Vercel transforma o app exportado aqui numa função; localmente use `npm run servidor`.
import 'express'
import app from './src/infra/http/app'

export default app
