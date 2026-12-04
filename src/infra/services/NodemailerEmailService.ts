// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
import nodemailer from 'nodemailer'
import { DenunciaFoto, IEmailService } from '../../model/services/IEmailService'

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
    const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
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
}
