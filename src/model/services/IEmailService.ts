// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
/** Denúncia de uma foto do portfólio, enviada para o e-mail do suporte. */
export interface DenunciaFoto {
  fotoId: string
  imageUrl: string
  profissional: string
  barbershopId: string
  denuncianteId: string
  denuncianteEmail: string
  motivo: string | null
}

export interface IEmailService {
  enviarEmailRecuperacaoSenha(destinatario: string, linkRedefinicao: string): Promise<void>
  enviarDenunciaFoto(denuncia: DenunciaFoto): Promise<void>
}
