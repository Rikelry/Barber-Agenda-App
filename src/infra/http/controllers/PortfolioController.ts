// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { Request, Response, NextFunction } from 'express'
import {
  IAdicionarFotoPortfolioUseCase,
  IDenunciarFotoPortfolioUseCase,
  IListarPortfolioUseCase,
  IRemoverFotoPortfolioUseCase,
} from '../../../usecase/IPortfolioServerUseCases'
import { AppError } from '../../errors/AppError'

const usuario = (req: Request) => {
  if (!req.usuario) throw new AppError('Usuário não autenticado.', 401, 'UNAUTHORIZED')
  return req.usuario
}

export class PortfolioController {
  constructor(
    private readonly listar: IListarPortfolioUseCase,
    private readonly adicionar: IAdicionarFotoPortfolioUseCase,
    private readonly remover: IRemoverFotoPortfolioUseCase,
    private readonly denunciarFoto: IDenunciarFotoPortfolioUseCase
  ) {}

  async denunciar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo : null
      await this.denunciarFoto.executar(req.params.id as string, usuario(req).id, motivo)
      res.status(204).send()
    } catch (e) {
      next(e)
    }
  }

  async doProfissional(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      usuario(req)
      res.status(200).json(await this.listar.porProfissional(req.params.professionalId as string))
    } catch (e) {
      next(e)
    }
  }

  async daBarbearia(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      usuario(req)
      res.status(200).json(await this.listar.porBarbearia(req.params.barbershopId as string))
    } catch (e) {
      next(e)
    }
  }

  async meu(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(200).json(await this.listar.meu(usuario(req).id))
    } catch (e) {
      next(e)
    }
  }

  async destaques(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      usuario(req)
      res.status(200).json(await this.listar.destaques())
    } catch (e) {
      next(e)
    }
  }

  async publicar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { imageUrl, caption, serviceId, featured, clientConsent } = req.body
      const foto = await this.adicionar.executar({ userId: usuario(req).id, imageUrl, caption, serviceId, featured, clientConsent })
      res.status(201).json(foto)
    } catch (e) {
      next(e)
    }
  }

  async excluir(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.remover.executar(req.params.id as string, usuario(req).id)
      res.status(204).send()
    } catch (e) {
      next(e)
    }
  }
}
