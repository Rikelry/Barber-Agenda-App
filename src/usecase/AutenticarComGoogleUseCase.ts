// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { IAutenticarComGoogleUseCase } from './IAutenticarComGoogleUseCase'
import { IVerificadorTokenGoogle } from '../model/services/IVerificadorTokenGoogle'
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { GoogleLoginDTO, LoginResponseDTO } from '../infra/http/dtos/UsuarioDTO'
import { Usuario, paraUsuarioPublico } from '../model/entities/Usuario'
import { construirRolesUsuario } from './shared/construirRolesUsuario'
import { assinarToken } from '../infra/utils/jwt'
import { AppError } from '../infra/errors/AppError'

/**
 * Login com Google: valida o ID token junto ao Google e autentica o usuário
 * existente (por e-mail ou googleId) ou cria a conta automaticamente como
 * `cliente`. Contas Google não têm senha (passwordHash nulo).
 */
export class AutenticarComGoogleUseCase implements IAutenticarComGoogleUseCase {
  constructor(
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly verificadorTokenGoogle: IVerificadorTokenGoogle,
    private readonly barbeariaRepository: IBarbeariaRepository,
    private readonly profissionalRepository: IProfissionalRepository
  ) {}

  async executar(dados: GoogleLoginDTO): Promise<LoginResponseDTO> {
    const payload = await this.verificadorTokenGoogle.verificar(dados.idToken)

    if (!payload.email) {
      throw new AppError('Não foi possível validar a sua conta Google. Tente novamente.', 401, 'INVALID_GOOGLE_TOKEN')
    }

    const email = payload.email.trim().toLowerCase()
    const nomeExibicao =
      [payload.givenName, payload.familyName].filter(Boolean).join(' ').trim() ||
      payload.name ||
      email.split('@')[0]

    let usuario = await this.usuarioRepository.buscarPorEmail(email)

    if (!usuario) {
      usuario = await this.usuarioRepository.buscarPorGoogleId(payload.sub)
    }

    if (!usuario) {
      usuario = await this.usuarioRepository.criar({
        name: nomeExibicao,
        email,
        phone: '',
        passwordHash: null,
        role: 'cliente',
        avatarUrl: payload.picture ?? null,
        googleId: payload.sub,
        nameEditedAt: null,
        avatarEditedAt: null,
      })
    } else {
      const dadosAtualizacao: Partial<
        Pick<Usuario, 'name' | 'googleId' | 'avatarUrl' | 'nameEditedAt' | 'avatarEditedAt'>
      > = {}

      if (!usuario.googleId) dadosAtualizacao.googleId = payload.sub

      if (!usuario.nameEditedAt && nomeExibicao && nomeExibicao !== usuario.name) {
        dadosAtualizacao.name = nomeExibicao
      }

      if (!usuario.avatarEditedAt && payload.picture && payload.picture !== usuario.avatarUrl) {
        dadosAtualizacao.avatarUrl = payload.picture
      }

      if (Object.keys(dadosAtualizacao).length > 0) {
        usuario = await this.usuarioRepository.atualizar(usuario.id, dadosAtualizacao)
      }
    }

    const roles = await construirRolesUsuario(usuario, this.barbeariaRepository, this.profissionalRepository)

    const token = assinarToken({
      id: usuario.id,
      email: usuario.email,
      role: usuario.role,
      roles,
    })

    return { token, usuario: { ...paraUsuarioPublico(usuario), roles } }
  }
}
