// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
// modules/usuarios/domain/Usuario.ts
// 'admin' não fica em users.role: vem de users.is_admin (moderação de barbearias, issue #30).
export type Role = 'cliente' | 'profissional' | 'owner' | 'admin'

export interface Usuario {
  id: string
  name: string
  email: string
  phone: string
  passwordHash: string | null
  role: Role
  avatarUrl: string | null
  googleId: string | null
  nameEditedAt: string | null
  avatarEditedAt: string | null
  /** Modera barbearias (users.is_admin, ligado à mão por SQL). */
  isAdmin?: boolean
  createdAt: string
  updatedAt: string
}

export type UsuarioPublico = Omit<Usuario, 'passwordHash' | 'googleId' | 'nameEditedAt' | 'avatarEditedAt' | 'isAdmin'>

export function paraUsuarioPublico(usuario: Usuario): UsuarioPublico {
  const { passwordHash, googleId, nameEditedAt, avatarEditedAt, isAdmin, ...usuarioPublico } = usuario
  return usuarioPublico
}
