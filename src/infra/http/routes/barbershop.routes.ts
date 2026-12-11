// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Router } from 'express'
import { BarbeariaController } from '../controllers/BarbeariaController'
import { BusinessHoursController } from '../controllers/BusinessHoursController'
import { DenunciaBarbeariaController } from '../controllers/DenunciaBarbeariaController'
import { validate } from '../middlewares/validate'
import { autenticar, autorizar } from '../middlewares/autenticar'
import {
  criarBarbeariaSchema,
  atualizarBarbeariaSchema,
  moderarBarbeariaSchema,
  denunciarBarbeariaSchema,
  aplicarSancaoSchema,
} from '../schemas/BarbeariaSchema'
import { CriarHorarioSchema } from '../schemas/BusinessHoursSchema'

export function routerBarbershop(
  controller: BarbeariaController,
  businessHoursController: BusinessHoursController,
  denunciaController?: DenunciaBarbeariaController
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

  // Issue #47 — denúncias e sanções. Também antes de '/:id'.
  if (denunciaController) {
    router.get('/denuncias', autenticar, autorizar('admin'), (req, res, next) =>
      denunciaController.listarDenuncias(req, res, next)
    )
    router.post('/denuncias/:denunciaId/descartar', autenticar, autorizar('admin'), (req, res, next) =>
      denunciaController.descartar(req, res, next)
    )
    router.get('/sancionadas', autenticar, autorizar('admin'), (req, res, next) =>
      denunciaController.listarSancionadas(req, res, next)
    )
    router.post('/:id/denunciar', autenticar, validate(denunciarBarbeariaSchema), (req, res, next) =>
      denunciaController.denunciar(req, res, next)
    )
    router.post('/:id/sancoes', autenticar, autorizar('admin'), validate(aplicarSancaoSchema), (req, res, next) =>
      denunciaController.aplicarSancao(req, res, next)
    )
  }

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
