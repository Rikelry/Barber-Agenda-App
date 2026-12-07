// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Router } from 'express'
import { BarbeariaController } from '../controllers/BarbeariaController'
import { BusinessHoursController } from '../controllers/BusinessHoursController'
import { validate } from '../middlewares/validate'
import { autenticar, autorizar } from '../middlewares/autenticar'
import { criarBarbeariaSchema, atualizarBarbeariaSchema, moderarBarbeariaSchema } from '../schemas/BarbeariaSchema'
import { CriarHorarioSchema } from '../schemas/BusinessHoursSchema'

export function routerBarbershop(
  controller: BarbeariaController,
  businessHoursController: BusinessHoursController
) {
  const router = Router()

  // RF031 — Criação de barbearia
  router.post('/', autenticar, validate(criarBarbeariaSchema), (req, res, next) =>
    controller.criar(req, res, next)
  )

  // RF032 — Listagem de barbearias
  router.get('/', autenticar, (req, res, next) => controller.listar(req, res, next))

  // Issue #30 — moderação (admin). Antes de '/:id' para "moderacao" não virar um id.
  router.get('/moderacao', autenticar, autorizar('admin'), (req, res, next) =>
    controller.listarEmAnalise(req, res, next)
  )
  router.post('/:id/moderacao', autenticar, autorizar('admin'), validate(moderarBarbeariaSchema), (req, res, next) =>
    controller.moderar(req, res, next)
  )

  // RF032 — Detalhes de uma barbearia
  router.get('/:id', autenticar, (req, res, next) => controller.buscarPorId(req, res, next))

  // RF033 — Atualização de dados da barbearia (owner)
  router.patch('/:id', autenticar, validate(atualizarBarbeariaSchema), (req, res, next) =>
    controller.atualizar(req, res, next)
  )

  // RF020 — Horários de funcionamento
  router.post('/:id/hours', autenticar, validate(CriarHorarioSchema), (req, res, next) =>
    businessHoursController.criar(req, res, next)
  )
  router.get('/:id/hours', autenticar, (req, res, next) =>
    businessHoursController.listar(req, res, next)
  )

  return router
}
