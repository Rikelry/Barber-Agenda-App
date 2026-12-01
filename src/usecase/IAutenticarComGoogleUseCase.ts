// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import { GoogleLoginDTO, LoginResponseDTO } from '../infra/http/dtos/UsuarioDTO'

export interface IAutenticarComGoogleUseCase {
  executar(dados: GoogleLoginDTO): Promise<LoginResponseDTO>
}
