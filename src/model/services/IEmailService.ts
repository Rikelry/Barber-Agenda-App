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

/** Barbearia nova aguardando análise, avisada ao suporte (issue #30). */
export interface BarbeariaParaAnalise {
  barbershopId: string
  nome: string
  endereco: string
  telefone: string
  avatarUrl: string | null
  donoNome: string
  donoEmail: string
}

/** Resultado da análise, avisado ao dono. */
export interface ResultadoModeracao {
  destinatario: string
  nomeBarbearia: string
  aprovada: boolean
  motivo: string | null
}

/** Denúncia de uma barbearia (issue #47), enviada para o e-mail do suporte. */
export interface DenunciaBarbeariaEmail {
  barbershopId: string
  nome: string
  avatarUrl: string | null
  donoNome: string
  donoEmail: string
  denuncianteId: string
  denuncianteEmail: string
  /** Rótulo da diretriz (ex.: "Racismo ou discurso de ódio"). */
  motivo: string
  descricao: string | null
}

/** Aviso, bloqueio, banimento ou reativação, avisado ao dono. */
export interface SancaoEmail {
  destinatario: string
  nomeBarbearia: string
  acao: 'aviso' | 'bloqueio' | 'banimento' | 'reativacao'
  /** Rótulo da diretriz violada; null na reativação. */
  diretriz: string | null
  mensagem: string | null
}

export interface IEmailService {
  enviarEmailRecuperacaoSenha(destinatario: string, linkRedefinicao: string): Promise<void>
  enviarDenunciaFoto(denuncia: DenunciaFoto): Promise<void>
  enviarBarbeariaParaAnalise(barbearia: BarbeariaParaAnalise): Promise<void>
  enviarResultadoModeracao(resultado: ResultadoModeracao): Promise<void>
  enviarDenunciaBarbearia(denuncia: DenunciaBarbeariaEmail): Promise<void>
  enviarSancao(sancao: SancaoEmail): Promise<void>
}
