// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Request, Response, NextFunction } from 'express'
import {
  IAplicarSancaoUseCase,
  IDenunciarBarbeariaUseCase,
  IDescartarDenunciaUseCase,
  IListarBarbeariasSancionadasUseCase,
  IListarDenunciasUseCase,
} from '../../../usecase/IDenunciaBarbeariaUseCases'
import { AppError } from '../../errors/AppError'

const usuario = (req: Request) => {
  if (!req.usuario) throw new AppError('Usuário não autenticado.', 401, 'UNAUTHORIZED')
  return req.usuario
}

/** Denúncia de barbearia (issue #47) e sanções do administrador. */
export class DenunciaBarbeariaController {
  constructor(
    private readonly denunciarUseCase: IDenunciarBarbeariaUseCase,
    private readonly listarDenunciasUseCase: IListarDenunciasUseCase,
    private readonly descartarUseCase: IDescartarDenunciaUseCase,
    private readonly aplicarSancaoUseCase: IAplicarSancaoUseCase,
    private readonly listarSancionadasUseCase: IListarBarbeariasSancionadasUseCase
  ) {}

  async denunciar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.denunciarUseCase.executar(req.params.id as string, usuario(req).id, req.body)
      res.status(204).send()
    } catch (e) {
      next(e)
    }
  }

  async listarDenuncias(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(200).json(await this.listarDenunciasUseCase.executar())
    } catch (e) {
      next(e)
    }
  }

  async descartar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.descartarUseCase.executar(req.params.denunciaId as string, usuario(req).id)
      res.status(204).send()
    } catch (e) {
      next(e)
    }
  }

  async aplicarSancao(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(200).json(await this.aplicarSancaoUseCase.executar(req.params.id as string, usuario(req).id, req.body))
    } catch (e) {
      next(e)
    }
  }

  async listarSancionadas(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(200).json(await this.listarSancionadasUseCase.executar())
    } catch (e) {
      next(e)
    }
  }
}
