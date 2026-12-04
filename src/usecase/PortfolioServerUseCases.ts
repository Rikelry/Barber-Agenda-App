// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { FotoPortfolio } from '../model/entities/FotoPortfolio'
import { IPortfolioRepository } from '../model/datasources/IPortfolioRepository'
import {
  AdicionarFotoDTO,
  IAdicionarFotoPortfolioUseCase,
  IListarPortfolioUseCase,
  IDenunciarFotoPortfolioUseCase,
  IRemoverFotoPortfolioUseCase,
} from './IPortfolioServerUseCases'
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { IEmailService } from '../model/services/IEmailService'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { IServicoRepository } from '../model/datasources/IServicoRepository'
import { AppError } from '../infra/errors/AppError'

/** Quantas fotos marcadas aparecem nas Inspirações do Início. */
const LIMITE_DESTAQUES = 12

async function meuProfissional(profissionais: IProfissionalRepository, userId: string) {
  const profissional = await profissionais.buscarPorUserId(userId)
  if (!profissional) {
    throw new AppError('Só profissionais têm portfólio.', 403, 'NOT_A_PROFESSIONAL')
  }
  return profissional
}

/** Portfólio — qualquer usuário logado vê as fotos de um profissional ou de uma barbearia. */
export class ListarPortfolioUseCase implements IListarPortfolioUseCase {
  constructor(
    private readonly portfolio: IPortfolioRepository,
    private readonly profissionais: IProfissionalRepository
  ) {}

  porProfissional(professionalId: string): Promise<FotoPortfolio[]> {
    return this.portfolio.listarPorProfissional(professionalId)
  }

  porBarbearia(barbershopId: string): Promise<FotoPortfolio[]> {
    return this.portfolio.listarPorBarbearia(barbershopId)
  }

  async meu(userId: string): Promise<FotoPortfolio[]> {
    const profissional = await meuProfissional(this.profissionais, userId)
    return this.portfolio.listarPorProfissional(profissional.id)
  }

  destaques(): Promise<FotoPortfolio[]> {
    return this.portfolio.listarDestaques(LIMITE_DESTAQUES)
  }
}

/**
 * Portfólio — o profissional publica uma foto do próprio trabalho.
 * Exige a confirmação de que o cliente autorizou a publicação (LGPD) e, se houver
 * serviço, que ele seja da barbearia onde o profissional atende.
 */
export class AdicionarFotoPortfolioUseCase implements IAdicionarFotoPortfolioUseCase {
  constructor(
    private readonly portfolio: IPortfolioRepository,
    private readonly profissionais: IProfissionalRepository,
    private readonly servicos: IServicoRepository
  ) {}

  async executar(dados: AdicionarFotoDTO): Promise<FotoPortfolio> {
    const profissional = await meuProfissional(this.profissionais, dados.userId)
    if (!dados.clientConsent) {
      throw new AppError('Confirme que o cliente autorizou a publicação da foto.', 400, 'CONSENT_REQUIRED')
    }
    if (dados.serviceId) {
      const servico = await this.servicos.buscarPorId(dados.serviceId, profissional.barbershopId)
      if (!servico) throw new AppError('Serviço não encontrado nesta barbearia.', 404, 'SERVICE_NOT_FOUND')
    }
    return this.portfolio.criar({
      professionalId: profissional.id,
      imageUrl: dados.imageUrl,
      caption: dados.caption?.trim() || null,
      serviceId: dados.serviceId ?? null,
      featured: dados.featured ?? false,
      clientConsent: true,
    })
  }
}

/** Portfólio — só o dono da foto (o profissional que publicou) pode removê-la. */
/**
 * Remove uma foto do portfólio. Pode remover quem publicou (o próprio profissional) e o dono da
 * barbearia do profissional, que modera as fotos da equipe (política de conteúdo do Google Play).
 */
export class RemoverFotoPortfolioUseCase implements IRemoverFotoPortfolioUseCase {
  constructor(
    private readonly portfolio: IPortfolioRepository,
    private readonly profissionais: IProfissionalRepository,
    private readonly barbearias: IBarbeariaRepository
  ) {}

  async executar(fotoId: string, userId: string): Promise<void> {
    const foto = await this.portfolio.buscarPorId(fotoId)
    if (!foto) throw new AppError('Foto não encontrada.', 404, 'PHOTO_NOT_FOUND')

    const meusVinculos = await this.profissionais.listarPorUserId(userId)
    const ehMinha = meusVinculos.some((v) => v.id === foto.professionalId)
    const barbearia = ehMinha ? null : await this.barbearias.buscarPorId(foto.barbershopId)
    if (!ehMinha && barbearia?.ownerId !== userId) {
      throw new AppError('Você não tem permissão para acessar este recurso.', 403, 'FORBIDDEN')
    }
    await this.portfolio.remover(fotoId)
  }
}

/** Denúncia de foto imprópria: vai por e-mail para o suporte, que analisa e remove. */
export class DenunciarFotoPortfolioUseCase implements IDenunciarFotoPortfolioUseCase {
  constructor(
    private readonly portfolio: IPortfolioRepository,
    private readonly usuarios: IUsuarioRepository,
    private readonly email: IEmailService
  ) {}

  async executar(fotoId: string, userId: string, motivo: string | null): Promise<void> {
    const foto = await this.portfolio.buscarPorId(fotoId)
    if (!foto) throw new AppError('Foto não encontrada.', 404, 'PHOTO_NOT_FOUND')
    const denunciante = await this.usuarios.buscarPorId(userId)
    await this.email.enviarDenunciaFoto({
      fotoId: foto.id,
      imageUrl: foto.imageUrl,
      profissional: foto.professionalName,
      barbershopId: foto.barbershopId,
      denuncianteId: userId,
      denuncianteEmail: denunciante?.email ?? 'desconhecido',
      motivo: motivo?.trim() || null,
    })
  }
}
