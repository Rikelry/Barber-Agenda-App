// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import nodemailer from 'nodemailer'
import {
  BarbeariaParaAnalise,
  DenunciaBarbeariaEmail,
  DenunciaFoto,
  IEmailService,
  ResultadoModeracao,
  SancaoEmail,
} from '../../model/services/IEmailService'

const escapar = (t: string) =>
  t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

/**
 * Implementação do envio de e-mail via Gmail (SMTP), usando Nodemailer.
 * Não exige domínio próprio nem verificação de DNS — só uma conta Gmail
 * e uma "senha de app" gerada em https://myaccount.google.com/apppasswords
 *
 * Variáveis de ambiente necessárias (ver .env.example):
 *   EMAIL_USER      -> conta Gmail que vai enviar (ex: barberagenda@gmail.com)
 *   EMAIL_APP_PASSWORD -> senha de app de 16 dígitos (não é a senha normal da conta)
 */
export class NodemailerEmailService implements IEmailService {
  private readonly transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD,
    },
  })

  async enviarEmailRecuperacaoSenha(destinatario: string, linkRedefinicao: string): Promise<void> {
    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: destinatario,
      subject: 'Recuperação de senha — Barber Agenda',
      html: `
        <p>Você solicitou a redefinição da sua senha no Barber Agenda.</p>
        <p><a href="${linkRedefinicao}">Clique aqui para criar uma nova senha</a></p>
        <p>Este link expira em 30 minutos. Se você não pediu isso, pode ignorar este e-mail.</p>
      `,
    })
  }

  /** A denúncia vai para a caixa do próprio suporte (EMAIL_USER), que analisa e remove se for o caso. */
  async enviarDenunciaFoto(d: DenunciaFoto): Promise<void> {
    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: `Denúncia de foto do portfólio (${d.fotoId})`,
      html: `
        <p>Uma foto do portfólio foi denunciada no app.</p>
        <ul>
          <li><b>Foto:</b> <a href="${escapar(d.imageUrl)}">${escapar(d.imageUrl)}</a> (id ${escapar(d.fotoId)})</li>
          <li><b>Publicada por:</b> ${escapar(d.profissional)} (barbearia ${escapar(d.barbershopId)})</li>
          <li><b>Denunciada por:</b> ${escapar(d.denuncianteEmail)} (usuário ${escapar(d.denuncianteId)})</li>
          <li><b>Motivo:</b> ${d.motivo ? escapar(d.motivo) : 'não informado'}</li>
        </ul>
        <p>Para remover, apague a linha da tabela portfolio_fotos com esse id.</p>
      `,
    })
  }

  async enviarBarbeariaParaAnalise(b: BarbeariaParaAnalise): Promise<void> {
    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: `Barbearia aguardando análise: ${b.nome}`,
      html: `
        <p>Uma barbearia nova foi cadastrada e está aguardando análise.</p>
        <ul>
          <li><b>Nome:</b> ${escapar(b.nome)} (id ${escapar(b.barbershopId)})</li>
          <li><b>Endereço:</b> ${escapar(b.endereco)}</li>
          <li><b>Telefone:</b> ${escapar(b.telefone)}</li>
          <li><b>Foto:</b> ${b.avatarUrl ? `<a href="${escapar(b.avatarUrl)}">${escapar(b.avatarUrl)}</a>` : 'sem foto'}</li>
          <li><b>Dono:</b> ${escapar(b.donoNome)} (${escapar(b.donoEmail)})</li>
        </ul>
        <p>Para aprovar ou recusar, entre no app com uma conta de administrador: Perfil &rsaquo; Moderação &rsaquo; Novas.</p>
      `,
    })
  }

  async enviarResultadoModeracao(r: ResultadoModeracao): Promise<void> {
    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: r.destinatario,
      subject: r.aprovada ? `${r.nomeBarbearia} foi aprovada no Barber Agenda` : `${r.nomeBarbearia} não foi aprovada no Barber Agenda`,
      html: r.aprovada
        ? `<p>Boa notícia: <b>${escapar(r.nomeBarbearia)}</b> foi aprovada e já aparece para os clientes no app.</p>`
        : `
          <p><b>${escapar(r.nomeBarbearia)}</b> não foi aprovada.</p>
          <p><b>Motivo:</b> ${escapar(r.motivo ?? 'não informado')}</p>
          <p>Corrija os dados em Minhas barbearias e salve: ela volta para análise.</p>
        `,
    })
  }

  async enviarDenunciaBarbearia(d: DenunciaBarbeariaEmail): Promise<void> {
    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: `Denúncia de barbearia: ${d.nome}`,
      html: `
        <p>Uma barbearia foi denunciada no app.</p>
        <ul>
          <li><b>Barbearia:</b> ${escapar(d.nome)} (id ${escapar(d.barbershopId)})</li>
          <li><b>Foto:</b> ${d.avatarUrl ? `<a href="${escapar(d.avatarUrl)}">${escapar(d.avatarUrl)}</a>` : 'sem foto'}</li>
          <li><b>Dono:</b> ${escapar(d.donoNome)} (${escapar(d.donoEmail)})</li>
          <li><b>Denunciada por:</b> ${escapar(d.denuncianteEmail)} (usuário ${escapar(d.denuncianteId)})</li>
          <li><b>Motivo:</b> ${escapar(d.motivo)}</li>
          <li><b>Relato:</b> ${d.descricao ? escapar(d.descricao) : 'não informado'}</li>
        </ul>
        <p>Para dar um aviso, bloquear ou banir, entre no app com uma conta de administrador: Perfil &rsaquo; Moderação &rsaquo; Denúncias.</p>
      `,
    })
  }

  async enviarSancao(s: SancaoEmail): Promise<void> {
    const nome = escapar(s.nomeBarbearia)
    const conteudo = {
      aviso: {
        assunto: `Aviso sobre ${s.nomeBarbearia} no Barber Agenda`,
        texto: `<p><b>${nome}</b> recebeu um aviso por violar as diretrizes do Barber Agenda. Ela continua aparecendo para os clientes, mas novas violações podem levar ao bloqueio.</p>`,
      },
      bloqueio: {
        assunto: `${s.nomeBarbearia} foi bloqueada no Barber Agenda`,
        texto: `<p><b>${nome}</b> foi bloqueada por violar as diretrizes do Barber Agenda e não aparece para os clientes nem recebe agendamentos. Corrija o problema e responda este e-mail para pedir a reativação.</p>`,
      },
      banimento: {
        assunto: `${s.nomeBarbearia} foi banida do Barber Agenda`,
        texto: `<p><b>${nome}</b> foi banida por violar as diretrizes do Barber Agenda e saiu do app de forma definitiva.</p>`,
      },
      reativacao: {
        assunto: `${s.nomeBarbearia} foi reativada no Barber Agenda`,
        texto: `<p><b>${nome}</b> foi reativada e já aparece de novo para os clientes.</p>`,
      },
    }[s.acao]

    await this.transporter.sendMail({
      from: `"Barber Agenda" <${process.env.EMAIL_USER}>`,
      to: s.destinatario,
      subject: conteudo.assunto,
      html: `
        ${conteudo.texto}
        ${s.diretriz ? `<p><b>Diretriz violada:</b> ${escapar(s.diretriz)}</p>` : ''}
        ${s.mensagem ? `<p><b>Mensagem da equipe:</b> ${escapar(s.mensagem)}</p>` : ''}
      `,
    })
  }
}
