// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import bcrypt from 'bcrypt'
import { IProfissionalRepository } from '../model/datasources/IProfissionalRepository'
import { ICadastrarProfissionalUseCase } from './ICadastrarProfissionalUseCase'
import { CadastrarProfissionalDTO, ProfissionalResponseDTO } from '../infra/http/dtos/ProfissionalDTO'
import { IUsuarioRepository } from '../model/datasources/IUsuarioRepository'
import { IBarbeariaRepository } from '../model/datasources/IBarbeariaRepository'
import { AppError } from '../infra/errors/AppError'

/**
 * RF003 — Cadastro de profissionais na barbearia.
 * Apenas o owner da barbearia pode cadastrar profissionais (barbeiros.md, ADR-007).
 * Se o e-mail já tem conta no app (ex.: um cliente), essa conta entra na
 * equipe como está: nome, telefone e senha dela não mudam, e o papel de
 * profissional aparece no próximo login/refresh-token. Sem conta, o cadastro
 * cria uma conta nova com a senha informada e o vínculo na mesma operação.
 */
export class CadastrarProfissionalUseCase implements ICadastrarProfissionalUseCase {
  constructor(
    private readonly profissionalRepository: IProfissionalRepository,
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly barbeariaRepository: IBarbeariaRepository
  ) {}

  async executar(dados: CadastrarProfissionalDTO): Promise<ProfissionalResponseDTO> {
    const barbearia = await this.barbeariaRepository.buscarPorId(dados.barbershopId)

    if (!barbearia) {
      throw new AppError('Barbearia não encontrada.', 404, 'BARBERSHOP_NOT_FOUND')
    }

    if (barbearia.ownerId !== dados.ownerId) {
      throw new AppError('Você não tem permissão para acessar este recurso.', 403, 'FORBIDDEN')
    }

    const email = dados.email.trim().toLowerCase()
    const usuarioExistente = await this.usuarioRepository.buscarPorEmail(email)

    if (usuarioExistente) {
      const vinculos = await this.profissionalRepository.listarPorUserId(usuarioExistente.id)
      if (vinculos.some((v) => v.barbershopId === dados.barbershopId)) {
        throw new AppError('Essa pessoa já faz parte da equipe.', 409, 'ALREADY_IN_TEAM')
      }
      const vinculo = await this.profissionalRepository.criar({
        userId: usuarioExistente.id,
        barbershopId: dados.barbershopId,
        specialty: dados.specialty ?? null,
      })
      return {
        id: vinculo.id,
        barbershopId: vinculo.barbershopId,
        specialty: vinculo.specialty,
        createdAt: vinculo.createdAt,
        usuario: {
          id: usuarioExistente.id,
          name: usuarioExistente.name,
          email: usuarioExistente.email,
          phone: usuarioExistente.phone,
          role: usuarioExistente.role,
        },
      }
    }

    if (!dados.password) {
      throw new AppError(
        'Essa pessoa ainda não tem conta no app. Crie uma senha de acesso para ela.',
        400,
        'PASSWORD_REQUIRED'
      )
    }

    const SALT_ROUNDS = 10
    const passwordHash = await bcrypt.hash(dados.password, SALT_ROUNDS)

    const usuarioCriado = await this.usuarioRepository.criar({
      name: dados.name,
      email,
      phone: dados.phone,
      passwordHash,
      role: 'profissional',
      avatarUrl: null,
      googleId: null,
      nameEditedAt: null,
      avatarEditedAt: null,
    })

    const profissionalCriado = await this.profissionalRepository.criar({
      userId: usuarioCriado.id,
      barbershopId: dados.barbershopId,
      specialty: dados.specialty ?? null,
    })

    return {
      id: profissionalCriado.id,
      barbershopId: profissionalCriado.barbershopId,
      specialty: profissionalCriado.specialty,
      createdAt: profissionalCriado.createdAt,
      usuario: {
        id: usuarioCriado.id,
        name: usuarioCriado.name,
        email: usuarioCriado.email,
        phone: usuarioCriado.phone,
        role: usuarioCriado.role,
      },
    }
  }
}
