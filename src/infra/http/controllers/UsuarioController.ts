// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
// usuarios/adapters/controllers/UsuarioController.ts
import { Request, Response, NextFunction } from 'express'
import { ICadastrarUsuarioUseCase } from '../../../usecase/ICadastrarUsuarioUseCase'
import { IAutenticarUsuarioUseCase } from '../../../usecase/IAutenticarUsuarioUseCase'
import { IBuscarUsuarioUseCase } from '../../../usecase/IBuscarUsuarioUseCase'
import { IEncerrarSessaoUseCase } from '../../../usecase/IEncerrarSessaoUseCase'
import { IAtualizarUsuarioUseCase } from '../../../usecase/IAtualizarUsuarioUseCase'
import { ISolicitarRecuperacaoSenhaUseCase } from '../../../usecase/ISolicitarRecuperacaoSenhaUseCase'
import { IRedefinirSenhaUseCase } from '../../../usecase/IRedefinirSenhaUseCase'
import { IExcluirContaUseCase } from '../../../usecase/IExcluirContaUseCase'
import { IRenovarTokenUseCase } from '../../../usecase/IRenovarTokenUseCase'
import { IAutenticarComGoogleUseCase } from '../../../usecase/IAutenticarComGoogleUseCase'

export class UsuarioController {
  constructor(
    private readonly cadastrarUsuarioUseCase: ICadastrarUsuarioUseCase,
    private readonly autenticarUsuarioUseCase: IAutenticarUsuarioUseCase,
    private readonly buscarUsuarioUseCase: IBuscarUsuarioUseCase,
    private readonly encerrarSessaoUseCase: IEncerrarSessaoUseCase,
    private readonly atualizarUsuarioUseCase: IAtualizarUsuarioUseCase,
    private readonly solicitarRecuperacaoSenhaUseCase: ISolicitarRecuperacaoSenhaUseCase,
    private readonly redefinirSenhaUseCase: IRedefinirSenhaUseCase,
    private readonly excluirContaUseCase: IExcluirContaUseCase,
    private readonly renovarTokenUseCase: IRenovarTokenUseCase,
    private readonly autenticarComGoogleUseCase: IAutenticarComGoogleUseCase
  ) { }

  async cadastrar(req: Request, res: Response, next: NextFunction) {
    try {
      const usuario = await this.cadastrarUsuarioUseCase.executar(req.body)
      return res.status(201).json({ usuario })
    } catch (err) {
      next(err)
    }
  }

  async excluirConta(req: Request, res: Response, next: NextFunction) {
    try {
      await this.excluirContaUseCase.execute(req.usuario!.id)
      return res.status(204).send()
    } catch (err) {
      next(err)
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.autenticarUsuarioUseCase.executar(req.body)
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }

  async loginComGoogle(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.autenticarComGoogleUseCase.executar(req.body)
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }

  // Reemite o token com os papéis (roles) recalculados — ver RenovarTokenUseCase
  async renovarToken(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.renovarTokenUseCase.executar(req.usuario!.id)
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const usuario = await this.buscarUsuarioUseCase.executar(req.usuario!.id)
      return res.status(200).json({ usuario })
    } catch (err) {
      next(err)
    }
  }

  // RF018 — logout é client-side no MVP (ver usuarios.md)
  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.encerrarSessaoUseCase.executar()
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }

  // RF019 — Atualização de dados (nome, telefone e/ou senha)
  async atualizar(req: Request, res: Response, next: NextFunction) {
    try {
      const usuario = await this.atualizarUsuarioUseCase.executar(req.usuario!.id, req.body)
      return res.status(200).json({ usuario })
    } catch (err) {
      next(err)
    }
  }

  // RF030 (etapa 1) — Solicitar recuperação de senha
  async esqueciSenha(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.solicitarRecuperacaoSenhaUseCase.executar(req.body)
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }

  // RF030 (etapa 2) — Redefinir senha com o token recebido por e-mail
  async redefinirSenha(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = await this.redefinirSenhaUseCase.executar(req.body)
      return res.status(200).json(resultado)
    } catch (err) {
      next(err)
    }
  }
}
