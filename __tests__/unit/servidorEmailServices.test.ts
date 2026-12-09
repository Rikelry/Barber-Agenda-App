import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { NodemailerEmailService } from "@/infra/services/NodemailerEmailService";
import { EmailNotificationService } from "@/infra/services/EmailNotificationService";

// O nodemailer abriria uma conexão SMTP de verdade; o mock intercepta o envio e deixa inspecionar
// a mensagem montada. Sem o mock, os testes tentariam conectar no Gmail.
const mockSendMail = jest.fn((..._args: unknown[]): Promise<unknown> => Promise.resolve({}));
const mockCreateTransport = jest.fn((..._args: unknown[]) => ({
  sendMail: (...args: unknown[]) => mockSendMail(...args),
}));

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: { createTransport: (...args: unknown[]) => mockCreateTransport(...args) },
}));

type MensagemEnviada = { from: string; to: string; subject: string; html: string };

const ultimaMensagem = (): MensagemEnviada => mockSendMail.mock.calls[0][0] as MensagemEnviada;

beforeEach(() => {
  mockSendMail.mockClear();
});

describe("NodemailerEmailService", () => {
  it("envia o e-mail de recuperação com o link de redefinição", async () => {
    await new NodemailerEmailService().enviarEmailRecuperacaoSenha(
      "cliente@exemplo.com",
      "https://app.barber/redefinir?token=abc",
    );

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const msg = ultimaMensagem();
    expect(msg.to).toBe("cliente@exemplo.com");
    expect(msg.subject).toContain("Recuperação de senha");
    expect(msg.html).toContain("https://app.barber/redefinir?token=abc");
  });

  it("escapa o HTML e indica motivo ausente na denúncia de foto", async () => {
    await new NodemailerEmailService().enviarDenunciaFoto({
      fotoId: "f<1>",
      imageUrl: "https://img/a&b.png",
      profissional: "João <Dono>",
      barbershopId: "b-1",
      denuncianteId: "u-1",
      denuncianteEmail: "den@exemplo.com",
      motivo: null,
    });

    const msg = ultimaMensagem();
    expect(msg.to).toBe(process.env.EMAIL_USER);
    expect(msg.subject).toBe("Denúncia de foto do portfólio (f<1>)");
    expect(msg.html).toContain("https://img/a&amp;b.png");
    expect(msg.html).toContain("João &lt;Dono&gt;");
    expect(msg.html).toContain("não informado");
  });

  it("mostra o motivo quando a denúncia informa um", async () => {
    await new NodemailerEmailService().enviarDenunciaFoto({
      fotoId: "f-2",
      imageUrl: "https://img/foto.png",
      profissional: "Maria",
      barbershopId: "b-2",
      denuncianteId: "u-2",
      denuncianteEmail: "den@exemplo.com",
      motivo: "conteúdo impróprio",
    });

    expect(ultimaMensagem().html).toContain("conteúdo impróprio");
  });
});

describe("EmailNotificationService", () => {
  it("notifica o cliente quando o agendamento é criado", async () => {
    await new EmailNotificationService().notificarAgendamentoCriado({
      clienteEmail: "cliente@exemplo.com",
      clienteNome: "Ana",
      profissionalNome: "Beto",
      servicoNome: "Corte",
      date: "2026-12-09",
      startTime: "14:30",
    });

    const msg = ultimaMensagem();
    expect(msg.to).toBe("cliente@exemplo.com");
    expect(msg.subject).toBe("Agendamento confirmado — Barber Agenda");
    expect(msg.html).toContain("Ana");
    expect(msg.html).toContain("09/12/2026 às 14:30");
  });

  it("notifica o cliente quando o agendamento é cancelado", async () => {
    await new EmailNotificationService().notificarAgendamentoCancelado({
      clienteEmail: "cliente@exemplo.com",
      clienteNome: "Ana",
      profissionalNome: "Beto",
      servicoNome: "Corte",
      date: "2026-01-31",
      startTime: "09:00",
    });

    const msg = ultimaMensagem();
    expect(msg.subject).toBe("Agendamento cancelado — Barber Agenda");
    expect(msg.html).toContain("31/01/2026 às 09:00");
  });
});
