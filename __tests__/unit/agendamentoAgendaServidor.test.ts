import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import type { Agendamento } from "@/model/entities/Agendamento";
import type { Barbearia } from "@/model/entities/Barbearia";
import type { BusinessHours } from "@/model/entities/HorarioFuncionamento";
import type { Profissional } from "@/model/entities/Profissional";
import type { Servico } from "@/model/entities/Servico";
import type { Usuario } from "@/model/entities/Usuario";
import type { IAgendamentoRepository } from "@/model/datasources/IAgendamentoRepository";
import type { IBarbeariaRepository } from "@/model/datasources/IBarbeariaRepository";
import type { IBusinessHoursRepository } from "@/model/datasources/IBusinessHoursRepository";
import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IServicoRepository } from "@/model/datasources/IServicoRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { DadosNotificacaoAgendamento, INotificationService } from "@/model/services/INotificationService";
import type { AgendaItemDTO } from "@/infra/http/dtos/AgendamentoDTO";
import type { IVerificarBloqueioUseCase } from "@/usecase/IVerificarBloqueioUseCase";

import { CriarAgendamentoUseCase } from "@/usecase/CriarAgendamentoUseCase";
import { CancelarAgendamentoUseCase } from "@/usecase/CancelarAgendamentoUseCase";
import { ConcluirAgendamentoUseCase } from "@/usecase/ConcluirAgendamentoUseCase";
import { ReagendarAgendamentoUseCase } from "@/usecase/ReagendarAgendamentoUseCase";
import { MudarAtendimentoUseCase } from "@/usecase/MudarAtendimentoUseCase";
import { ListarAgendaBarbeariaUseCase } from "@/usecase/ListarAgendaBarbeariaUseCase";
import { ListarAgendaProfissionalUseCase } from "@/usecase/ListarAgendaProfissionalUseCase";
import { ListarAgendamentosClienteUseCase } from "@/usecase/ListarAgendamentosClienteUseCase";
import { ResponderSolicitacaoUseCase } from "@/usecase/ResponderSolicitacaoUseCase";
import { ResponderSugestaoUseCase } from "@/usecase/ResponderSugestaoUseCase";
import { SugerirHorarioUseCase } from "@/usecase/SugerirHorarioUseCase";
import { MontarItensDeAgenda } from "@/usecase/MontarItensDeAgenda";

// Data bem no futuro (nunca "no passado") e o dia da semana calculado a partir dela,
// para casar com o horário de funcionamento do cenário.
const DATA = "2099-06-15";
const diaDe = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

// --- Fábricas de entidades ---

const barbearia = (over: Partial<Barbearia> = {}): Barbearia => ({
  id: "b1",
  name: "Barbearia do Zé",
  address: "Rua 1",
  phone: "0000",
  ownerId: "dono",
  avatarUrl: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const profissional = (over: Partial<Profissional> = {}): Profissional => ({
  id: "p1",
  userId: "u-prof",
  barbershopId: "b1",
  specialty: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const servico = (over: Partial<Servico> = {}): Servico => ({
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes: 30,
  price: 40,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const usuario = (over: Partial<Usuario> = {}): Usuario => ({
  id: "u1",
  name: "Lucas",
  email: "lucas@mail.com",
  phone: "11999999999",
  passwordHash: "hash-atual",
  role: "cliente",
  avatarUrl: null,
  googleId: null,
  nameEditedAt: null,
  avatarEditedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const horario = (over: Partial<BusinessHours> = {}): BusinessHours => ({
  id: "h1",
  barbershopId: "b1",
  dayOfWeek: diaDe(DATA),
  openTime: "09:00",
  closeTime: "18:00",
  ...over,
});

const agendamento = (over: Partial<Agendamento> = {}): Agendamento => ({
  id: "a1",
  clientId: "cliente",
  professionalId: "p1",
  serviceId: "s1",
  barbershopId: "b1",
  date: DATA,
  startTime: "09:00",
  endTime: "09:30",
  status: "pendente",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const itemAgenda = (over: Partial<AgendaItemDTO> = {}): AgendaItemDTO => ({
  id: "a1",
  barbershopId: "b1",
  status: "pendente",
  client: { id: "cliente", name: "Ana", phone: "11999999999" },
  professional: { id: "p1", name: "Lucas" },
  service: { id: "s1", name: "Corte", duration: 30 },
  date: DATA,
  startTime: "09:00",
  endTime: "09:30",
  rejectionReason: null,
  proposal: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

// --- Fábricas de dependências falsas ---

const criarAgendamentoRepo = (): jest.Mocked<IAgendamentoRepository> =>
  ({
    listarPorProfissional: jest.fn<(professionalId: string) => Promise<Agendamento[]>>(),
    listarPorProfissionalEData: jest.fn<(professionalId: string, date: string) => Promise<Agendamento[]>>(),
    listarPorCliente: jest.fn<(clientId: string) => Promise<Agendamento[]>>(),
    listarPorBarbearia: jest.fn<(barbershopId: string) => Promise<Agendamento[]>>(),
    criar: jest.fn<(data: Omit<Agendamento, "id" | "createdAt" | "updatedAt">) => Promise<Agendamento>>(),
    existeConflito:
      jest.fn<
        (
          professionalId: string,
          date: string,
          startTime: string,
          endTime: string,
          excludedId?: string
        ) => Promise<boolean>
      >(),
    buscarPorId: jest.fn<(id: string) => Promise<Agendamento | null>>(),
    atualizar: jest.fn<(id: string, data: Partial<Agendamento>) => Promise<Agendamento>>(),
  }) as unknown as jest.Mocked<IAgendamentoRepository>;

const criarProfissionalRepo = (): jest.Mocked<IProfissionalRepository> =>
  ({
    criar: jest.fn(),
    listarPorBarbershopId: jest.fn(),
    buscarPorId: jest.fn(),
    buscarPorUserId: jest.fn(),
    listarPorUserId: jest.fn(),
    buscarCompletoPorId: jest.fn(),
    buscarPorIdGlobal: jest.fn<(id: string) => Promise<Profissional | null>>(),
    atualizar: jest.fn(),
    remover: jest.fn(),
  }) as unknown as jest.Mocked<IProfissionalRepository>;

const criarServicoRepo = (): jest.Mocked<IServicoRepository> =>
  ({
    criar: jest.fn(),
    listarPorBarbershopId: jest.fn(),
    listarPorBarbershopIds: jest.fn(),
    buscarPorId: jest.fn<(id: string, barbershopId: string) => Promise<Servico | null>>(),
    atualizar: jest.fn(),
  }) as unknown as jest.Mocked<IServicoRepository>;

const criarBarbeariaRepo = (): jest.Mocked<IBarbeariaRepository> =>
  ({
    criar: jest.fn(),
    buscarPorOwnerId: jest.fn(),
    existePorOwnerId: jest.fn(),
    listar: jest.fn(),
    buscarPorId: jest.fn<(id: string) => Promise<Barbearia | null>>(),
    atualizar: jest.fn(),
  }) as unknown as jest.Mocked<IBarbeariaRepository>;

const criarBusinessHoursRepo = (): jest.Mocked<IBusinessHoursRepository> =>
  ({
    salvar: jest.fn(),
    listarPorBarbeariaId: jest.fn<(id: string) => Promise<BusinessHours[]>>(),
    listarPorBarbeariaIds: jest.fn(),
    atualizar: jest.fn(),
  }) as unknown as jest.Mocked<IBusinessHoursRepository>;

const criarUsuarioRepo = (): jest.Mocked<IUsuarioRepository> =>
  ({
    criar: jest.fn(),
    buscarPorId: jest.fn<(id: string) => Promise<Usuario | null>>(),
    buscarPorEmail: jest.fn(),
    buscarPorGoogleId: jest.fn(),
    atualizar: jest.fn(),
    deletar: jest.fn(),
  }) as unknown as jest.Mocked<IUsuarioRepository>;

const criarVerificarBloqueio = (): jest.Mocked<IVerificarBloqueioUseCase> =>
  ({
    executar: jest.fn<(professionalId: string, startsAt: string, endsAt: string) => Promise<boolean>>(),
  }) as unknown as jest.Mocked<IVerificarBloqueioUseCase>;

const criarNotificacao = (): jest.Mocked<INotificationService> =>
  ({
    notificarAgendamentoCriado: jest.fn<(d: DadosNotificacaoAgendamento) => Promise<void>>(),
    notificarAgendamentoCancelado: jest.fn<(d: DadosNotificacaoAgendamento) => Promise<void>>(),
  }) as unknown as jest.Mocked<INotificationService>;

const criarMontarItens = () => ({ executar: jest.fn<(a: Agendamento[]) => Promise<AgendaItemDTO[]>>() });

// Faz o fake de usuários devolver perfis diferentes por id (cliente e profissional).
const usuariosPorId = (usuarios: jest.Mocked<IUsuarioRepository>) => {
  usuarios.buscarPorId.mockImplementation(async (id) => {
    if (id === "u-prof") return usuario({ id: "u-prof", name: "Lucas" });
    if (id === "cliente") return usuario({ id: "cliente", name: "Ana", email: "cli@mail.com" });
    return null;
  });
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("CriarAgendamentoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const servicos = criarServicoRepo();
    const usuarios = criarUsuarioRepo();
    const horarios = criarBusinessHoursRepo();
    const bloqueio = criarVerificarBloqueio();
    const notificacao = criarNotificacao();
    const barbearias = criarBarbeariaRepo();
    // Barbearia aprovada: a moderação (issue #30) libera o agendamento.
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    return {
      agendamentos,
      profissionais,
      servicos,
      usuarios,
      horarios,
      bloqueio,
      notificacao,
      barbearias,
      caso: new CriarAgendamentoUseCase(agendamentos, profissionais, servicos, usuarios, horarios, bloqueio, notificacao, barbearias),
    };
  };

  const dto = { clientId: "cliente", professionalId: "p1", serviceId: "s1", date: DATA, time: "09:00" };

  it("recusa agendar para uma data no passado", async () => {
    const { caso } = montar();

    await expect(caso.executar({ ...dto, date: "2000-01-01" })).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_DATE",
    });
  });

  it("recusa quando o profissional não existe", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa quando o profissional foi removido", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ deletedAt: "2026-02-01T00:00:00.000Z" }));

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "PROFESSIONAL_NOT_FOUND" });
  });

  it("recusa agendar um horário com o próprio profissional", async () => {
    const { profissionais, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "cliente" }));

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 400, code: "SELF_BOOKING_NOT_ALLOWED" });
  });

  it("recusa quando o serviço não existe", async () => {
    const { profissionais, servicos, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 404, code: "SERVICE_NOT_FOUND" });
  });

  it("recusa quando o dia não tem horário de funcionamento", async () => {
    const { profissionais, servicos, horarios, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([]);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "SCHEDULE_CONFLICT" });
  });

  it("recusa quando o horário está fora do funcionamento", async () => {
    const { profissionais, servicos, horarios, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario({ openTime: "10:00" })]);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "SCHEDULE_CONFLICT" });
  });

  it("recusa quando há conflito com outro agendamento", async () => {
    const { profissionais, servicos, horarios, agendamentos, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(true);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "SCHEDULE_CONFLICT" });
  });

  it("recusa quando o profissional está indisponível no período", async () => {
    const { profissionais, servicos, horarios, agendamentos, bloqueio, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(true);

    await expect(caso.executar(dto)).rejects.toMatchObject({ statusCode: 409, code: "PROFESSIONAL_UNAVAILABLE" });
  });

  it("cria o agendamento pendente, calcula o fim e notifica o cliente", async () => {
    const { profissionais, servicos, horarios, agendamentos, usuarios, bloqueio, notificacao, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.criar.mockResolvedValue(agendamento({ startTime: "09:00:00", endTime: "09:30:00" }));
    usuariosPorId(usuarios);
    notificacao.notificarAgendamentoCriado.mockResolvedValue(undefined);

    const resultado = await caso.executar(dto);

    expect(agendamentos.criar).toHaveBeenCalledWith({
      clientId: "cliente",
      professionalId: "p1",
      serviceId: "s1",
      barbershopId: "b1",
      date: DATA,
      startTime: "09:00",
      endTime: "09:30",
      status: "pendente",
    });
    expect(bloqueio.executar).toHaveBeenCalledWith("p1", `${DATA}T09:00:00-03:00`, `${DATA}T09:30:00-03:00`);
    expect(notificacao.notificarAgendamentoCriado).toHaveBeenCalledWith({
      clienteEmail: "cli@mail.com",
      clienteNome: "Ana",
      profissionalNome: "Lucas",
      servicoNome: "Corte",
      date: DATA,
      startTime: "09:00",
    });
    expect(resultado).toMatchObject({
      id: "a1",
      status: "pendente",
      professional: { id: "p1", name: "Lucas" },
      service: { id: "s1", name: "Corte", duration: 30 },
      startTime: "09:00",
      endTime: "09:30",
    });
  });

  it("não notifica quando o cliente não é encontrado", async () => {
    const { profissionais, servicos, horarios, agendamentos, usuarios, bloqueio, notificacao, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.criar.mockResolvedValue(agendamento());
    usuarios.buscarPorId.mockResolvedValue(null);

    await caso.executar(dto);

    expect(notificacao.notificarAgendamentoCriado).not.toHaveBeenCalled();
  });

  it("notifica o cliente mesmo sem o nome do profissional", async () => {
    const { profissionais, servicos, horarios, agendamentos, usuarios, bloqueio, notificacao, caso } = montar();
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.criar.mockResolvedValue(agendamento());
    usuarios.buscarPorId.mockImplementation(async (id) =>
      id === "cliente" ? usuario({ id: "cliente", name: "Ana", email: "cli@mail.com" }) : null
    );
    notificacao.notificarAgendamentoCriado.mockResolvedValue(undefined);

    await caso.executar(dto);

    expect(notificacao.notificarAgendamentoCriado).toHaveBeenCalledWith(
      expect.objectContaining({ clienteEmail: "cli@mail.com", profissionalNome: "" })
    );
  });

  it("não derruba a criação quando a notificação falha", async () => {
    const { profissionais, servicos, horarios, agendamentos, usuarios, bloqueio, notificacao, caso } = montar();
    const erroEspiado = jest.spyOn(console, "error").mockImplementation(() => {});
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.criar.mockResolvedValue(agendamento());
    usuariosPorId(usuarios);
    notificacao.notificarAgendamentoCriado.mockRejectedValue(new Error("smtp fora"));

    await expect(caso.executar(dto)).resolves.toMatchObject({ id: "a1" });
    expect(erroEspiado).toHaveBeenCalled();

    erroEspiado.mockRestore();
  });
});

describe("CancelarAgendamentoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    const usuarios = criarUsuarioRepo();
    const servicos = criarServicoRepo();
    const notificacao = criarNotificacao();
    return {
      agendamentos,
      profissionais,
      barbearias,
      usuarios,
      servicos,
      notificacao,
      caso: new CancelarAgendamentoUseCase(agendamentos, profissionais, barbearias, usuarios, servicos, notificacao),
    };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "cliente")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quando o agendamento já está cancelado", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "cancelado" }));

    await expect(caso.executar("a1", "cliente")).rejects.toMatchObject({ statusCode: 400, code: "ALREADY_CANCELLED" });
  });

  it("permite ao próprio cliente cancelar", async () => {
    const { agendamentos, notificacao, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));
    notificacao.notificarAgendamentoCancelado.mockResolvedValue(undefined);

    await caso.executar("a1", "cliente");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "cancelado" });
  });

  it("permite ao profissional vinculado cancelar", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));

    await caso.executar("a1", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalled();
  });

  it("permite ao dono da barbearia cancelar", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));

    await caso.executar("a1", "dono");

    expect(agendamentos.atualizar).toHaveBeenCalled();
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "estranho")).rejects.toMatchObject({ statusCode: 403, code: "UNAUTHORIZED" });
  });

  it("notifica o cliente por melhor esforço após cancelar", async () => {
    const { agendamentos, profissionais, usuarios, servicos, notificacao, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", professionalId: "p1" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));
    usuarios.buscarPorId.mockImplementation(async (id) => {
      if (id === "cliente") return usuario({ id: "cliente", name: "Ana", email: "cli@mail.com" });
      if (id === "u-prof") return usuario({ id: "u-prof", name: "Lucas" });
      return null;
    });
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico({ name: "Corte" }));
    notificacao.notificarAgendamentoCancelado.mockResolvedValue(undefined);

    await caso.executar("a1", "cliente");

    expect(notificacao.notificarAgendamentoCancelado).toHaveBeenCalledWith({
      clienteEmail: "cli@mail.com",
      clienteNome: "Ana",
      profissionalNome: "Lucas",
      servicoNome: "Corte",
      date: DATA,
      startTime: "09:00",
    });
  });

  it("não notifica quando o cliente não é encontrado", async () => {
    const { agendamentos, usuarios, notificacao, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));
    usuarios.buscarPorId.mockResolvedValue(null);

    await caso.executar("a1", "cliente");

    expect(notificacao.notificarAgendamentoCancelado).not.toHaveBeenCalled();
  });

  it("notifica mesmo sem profissional e serviço encontrados", async () => {
    const { agendamentos, profissionais, usuarios, servicos, notificacao, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "cliente", name: "Ana", email: "cli@mail.com" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    servicos.buscarPorId.mockResolvedValue(null);
    notificacao.notificarAgendamentoCancelado.mockResolvedValue(undefined);

    await caso.executar("a1", "cliente");

    expect(notificacao.notificarAgendamentoCancelado).toHaveBeenCalledWith({
      clienteEmail: "cli@mail.com",
      clienteNome: "Ana",
      profissionalNome: "",
      servicoNome: "",
      date: DATA,
      startTime: "09:00",
    });
  });

  it("não derruba o cancelamento quando a notificação falha", async () => {
    const { agendamentos, profissionais, usuarios, servicos, notificacao, caso } = montar();
    const erroEspiado = jest.spyOn(console, "error").mockImplementation(() => {});
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "cliente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    notificacao.notificarAgendamentoCancelado.mockRejectedValue(new Error("smtp fora"));

    await expect(caso.executar("a1", "cliente")).resolves.toBeUndefined();
    expect(erroEspiado).toHaveBeenCalled();

    erroEspiado.mockRestore();
  });
});

describe("ConcluirAgendamentoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return { agendamentos, profissionais, barbearias, caso: new ConcluirAgendamentoUseCase(agendamentos, profissionais, barbearias) };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "u-prof")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quando o agendamento já está concluído", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "concluido" }));

    await expect(caso.executar("a1", "u-prof")).rejects.toMatchObject({ statusCode: 400, code: "ALREADY_COMPLETED" });
  });

  it("recusa concluir um agendamento em status não permitido", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));

    await expect(caso.executar("a1", "u-prof")).rejects.toMatchObject({ statusCode: 400, code: "INVALID_STATUS" });
  });

  it("conclui um atendimento aprovado pelo profissional", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "concluido" }));

    await caso.executar("a1", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "concluido" });
  });

  it("conclui um atendimento em andamento pelo dono da barbearia", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "em_andamento" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "concluido" }));

    await caso.executar("a1", "dono");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "concluido" });
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "estranho")).rejects.toMatchObject({ statusCode: 403, code: "UNAUTHORIZED" });
  });
});

describe("ReagendarAgendamentoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const servicos = criarServicoRepo();
    const usuarios = criarUsuarioRepo();
    const horarios = criarBusinessHoursRepo();
    const bloqueio = criarVerificarBloqueio();
    const barbearias = criarBarbeariaRepo();
    // Barbearia aprovada por padrão: reagendar só vale nela (issue #47).
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    return {
      agendamentos,
      profissionais,
      servicos,
      usuarios,
      horarios,
      bloqueio,
      barbearias,
      caso: new ReagendarAgendamentoUseCase(
        agendamentos,
        profissionais,
        servicos,
        usuarios,
        horarios,
        bloqueio,
        barbearias
      ),
    };
  };

  const dto = { date: DATA, time: "10:00" };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", dto, "estranho")).rejects.toMatchObject({
      statusCode: 403,
      code: "UNAUTHORIZED",
    });
  });

  it("recusa reagendar um agendamento em status não permitido", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "concluido" }));

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("recusa reagendar para uma data no passado", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));

    await expect(caso.executar("a1", { date: "2000-01-01", time: "10:00" }, "cliente")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_DATE",
    });
  });

  it("recusa quando o profissional não existe", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 404,
      code: "PROFESSIONAL_NOT_FOUND",
    });
  });

  it("recusa quando o serviço não existe", async () => {
    const { agendamentos, profissionais, servicos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 404,
      code: "SERVICE_NOT_FOUND",
    });
  });

  it("recusa quando o novo horário está fora do funcionamento", async () => {
    const { agendamentos, profissionais, servicos, horarios, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario({ openTime: "11:00" })]);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 409,
      code: "SCHEDULE_CONFLICT",
    });
  });

  it("recusa quando há conflito com outro agendamento", async () => {
    const { agendamentos, profissionais, servicos, horarios, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(true);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 409,
      code: "SCHEDULE_CONFLICT",
    });
    expect(agendamentos.existeConflito).toHaveBeenCalledWith("p1", DATA, "10:00", "10:30", "a1");
  });

  it("recusa quando o profissional está indisponível", async () => {
    const { agendamentos, profissionais, servicos, horarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(true);

    await expect(caso.executar("a1", dto, "cliente")).rejects.toMatchObject({
      statusCode: 409,
      code: "PROFESSIONAL_UNAVAILABLE",
    });
  });

  it("reagenda para o novo horário quando o cliente pede", async () => {
    const { agendamentos, profissionais, servicos, horarios, usuarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.atualizar.mockResolvedValue(agendamento({ date: DATA, startTime: "10:00:00", endTime: "10:30:00" }));
    usuariosPorId(usuarios);

    const resultado = await caso.executar("a1", dto, "cliente");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { date: DATA, startTime: "10:00", endTime: "10:30" });
    expect(resultado).toMatchObject({
      professional: { id: "p1", name: "Lucas" },
      startTime: "10:00",
      endTime: "10:30",
    });
  });

  it("reagenda quando quem pede é o profissional vinculado", async () => {
    const { agendamentos, profissionais, servicos, horarios, usuarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.atualizar.mockResolvedValue(agendamento({ startTime: "10:00:00", endTime: "10:30:00" }));
    usuariosPorId(usuarios);

    await caso.executar("a1", dto, "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalled();
  });

  it("reagenda quando quem pede é o dono da barbearia", async () => {
    const { agendamentos, profissionais, servicos, horarios, bloqueio, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.atualizar.mockResolvedValue(agendamento({ startTime: "10:00:00", endTime: "10:30:00" }));

    await caso.executar("a1", dto, "dono");

    expect(agendamentos.atualizar).toHaveBeenCalled();
  });
});

describe("MudarAtendimentoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return { agendamentos, profissionais, barbearias, caso: new MudarAtendimentoUseCase(agendamentos, profissionais, barbearias) };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "iniciar", "u-prof")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento());
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "iniciar", "estranho")).rejects.toMatchObject({
      statusCode: 403,
      code: "UNAUTHORIZED",
    });
  });

  it("recusa alterar um atendimento não confirmado", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));

    await expect(caso.executar("a1", "iniciar", "u-prof")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("inicia o atendimento movendo para em andamento", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "em_andamento" }));

    await caso.executar("a1", "iniciar", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "em_andamento" });
  });

  it("marca que o cliente não compareceu, pelo dono da barbearia", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "nao_compareceu" }));

    await caso.executar("a1", "nao_compareceu", "dono");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "nao_compareceu" });
  });
});

describe("ListarAgendaBarbeariaUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const barbearias = criarBarbeariaRepo();
    const montarItens = criarMontarItens();
    return {
      agendamentos,
      barbearias,
      montarItens,
      caso: new ListarAgendaBarbeariaUseCase(agendamentos, barbearias, montarItens as unknown as MontarItensDeAgenda),
    };
  };

  it("recusa quando a barbearia não existe", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("b1", "dono")).rejects.toMatchObject({
      statusCode: 404,
      code: "BARBERSHOP_NOT_FOUND",
    });
  });

  it("recusa quando quem consulta não é o dono", async () => {
    const { barbearias, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));

    await expect(caso.executar("b1", "outro")).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("monta a agenda com os agendamentos da barbearia", async () => {
    const { agendamentos, barbearias, montarItens, caso } = montar();
    barbearias.buscarPorId.mockResolvedValue(barbearia({ ownerId: "dono" }));
    agendamentos.listarPorBarbearia.mockResolvedValue([agendamento()]);
    montarItens.executar.mockResolvedValue([itemAgenda()]);

    const resultado = await caso.executar("b1", "dono");

    expect(agendamentos.listarPorBarbearia).toHaveBeenCalledWith("b1");
    expect(montarItens.executar).toHaveBeenCalledWith([agendamento()]);
    expect(resultado).toHaveLength(1);
  });
});

describe("ListarAgendaProfissionalUseCase", () => {
  it("monta a agenda a partir dos agendamentos do profissional", async () => {
    const agendamentos = criarAgendamentoRepo();
    const montarItens = criarMontarItens();
    agendamentos.listarPorProfissional.mockResolvedValue([agendamento()]);
    montarItens.executar.mockResolvedValue([itemAgenda()]);
    const caso = new ListarAgendaProfissionalUseCase(agendamentos, montarItens as unknown as MontarItensDeAgenda);

    const resultado = await caso.executar("p1");

    expect(agendamentos.listarPorProfissional).toHaveBeenCalledWith("p1");
    expect(resultado).toHaveLength(1);
  });
});

describe("ListarAgendamentosClienteUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const servicos = criarServicoRepo();
    const usuarios = criarUsuarioRepo();
    return {
      agendamentos,
      profissionais,
      servicos,
      usuarios,
      caso: new ListarAgendamentosClienteUseCase(agendamentos, profissionais, servicos, usuarios),
    };
  };

  it("formata os agendamentos do cliente com profissional e serviço", async () => {
    const { agendamentos, profissionais, servicos, usuarios, caso } = montar();
    agendamentos.listarPorCliente.mockResolvedValue([agendamento({ startTime: "09:00:00", endTime: "09:30:00" })]);
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ id: "p1", userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico({ id: "s1", name: "Corte", durationMinutes: 30 }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "u-prof", name: "Lucas" }));

    const [item] = await caso.executar("cliente");

    expect(agendamentos.listarPorCliente).toHaveBeenCalledWith("cliente");
    expect(item).toMatchObject({
      id: "a1",
      professional: { id: "p1", name: "Lucas" },
      service: { id: "s1", name: "Corte", duration: 30 },
      startTime: "09:00",
      endTime: "09:30",
      rejectionReason: null,
      proposal: null,
    });
  });

  it("usa fallbacks quando profissional, serviço ou nome não existem", async () => {
    const { agendamentos, profissionais, servicos, usuarios, caso } = montar();
    agendamentos.listarPorCliente.mockResolvedValue([agendamento()]);
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    servicos.buscarPorId.mockResolvedValue(null);
    usuarios.buscarPorId.mockResolvedValue(null);

    const [item] = await caso.executar("cliente");

    expect(item).toMatchObject({
      professional: { id: "", name: "" },
      service: { id: "", name: "", duration: 0 },
    });
  });

  it("deixa o nome do profissional vazio quando o usuário dele não é encontrado", async () => {
    const { agendamentos, profissionais, servicos, usuarios, caso } = montar();
    agendamentos.listarPorCliente.mockResolvedValue([agendamento()]);
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ id: "p1", userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    usuarios.buscarPorId.mockResolvedValue(null);

    const [item] = await caso.executar("cliente");

    expect(item.professional).toEqual({ id: "p1", name: "" });
  });

  it("busca profissional, serviço e nome uma única vez para agendamentos repetidos", async () => {
    const { agendamentos, profissionais, servicos, usuarios, caso } = montar();
    agendamentos.listarPorCliente.mockResolvedValue([agendamento({ id: "a1" }), agendamento({ id: "a2" })]);
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ id: "p1", userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico({ id: "s1" }));
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "u-prof", name: "Lucas" }));

    const resultado = await caso.executar("cliente");

    expect(resultado).toHaveLength(2);
    expect(profissionais.buscarPorIdGlobal).toHaveBeenCalledTimes(1);
    expect(servicos.buscarPorId).toHaveBeenCalledTimes(1);
    expect(usuarios.buscarPorId).toHaveBeenCalledTimes(1);
  });

  it("inclui a proposta de horário quando o agendamento aguarda o cliente", async () => {
    const { agendamentos, profissionais, servicos, usuarios, caso } = montar();
    agendamentos.listarPorCliente.mockResolvedValue([
      agendamento({
        status: "aguardando_cliente",
        proposedDate: DATA,
        proposedStartTime: "10:00:00",
        proposedEndTime: "10:30:00",
      }),
    ]);
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional());
    servicos.buscarPorId.mockResolvedValue(servico());
    usuarios.buscarPorId.mockResolvedValue(usuario({ id: "u-prof", name: "Lucas" }));

    const [item] = await caso.executar("cliente");

    expect(item.proposal).toEqual({ date: DATA, startTime: "10:00", endTime: "10:30" });
  });
});

describe("ResponderSolicitacaoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    return {
      agendamentos,
      profissionais,
      barbearias,
      caso: new ResponderSolicitacaoUseCase(agendamentos, profissionais, barbearias),
    };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "aprovar", "u-prof")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento());
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "aprovar", "estranho")).rejects.toMatchObject({
      statusCode: 403,
      code: "UNAUTHORIZED",
    });
  });

  it("recusa quando a solicitação já foi respondida", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));

    await expect(caso.executar("a1", "aprovar", "u-prof")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("aprova o pedido confirmando o horário", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "agendado" }));

    await caso.executar("a1", "aprovar", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "agendado" });
  });

  it("recusa o pedido guardando o motivo informado", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "recusado" }));

    await caso.executar("a1", "recusar", "u-prof", "  Sem agenda  ");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "recusado", rejectionReason: "Sem agenda" });
  });

  it("recusa o pedido sem motivo gravando nulo", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "recusado" }));

    await caso.executar("a1", "recusar", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", { status: "recusado", rejectionReason: null });
  });

  it("limita o motivo a 200 caracteres", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "recusado" }));

    await caso.executar("a1", "recusar", "u-prof", "x".repeat(250));

    const [, payload] = agendamentos.atualizar.mock.calls[0];
    expect((payload.rejectionReason as string).length).toBe(200);
  });
});

describe("ResponderSugestaoUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    return { agendamentos, caso: new ResponderSugestaoUseCase(agendamentos) };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", "aceitar", "cliente")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quem não é o cliente do agendamento", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente" }));

    await expect(caso.executar("a1", "aceitar", "outro")).rejects.toMatchObject({
      statusCode: 403,
      code: "UNAUTHORIZED",
    });
  });

  it("recusa quando não há horário sugerido", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ clientId: "cliente", status: "pendente" }));

    await expect(caso.executar("a1", "aceitar", "cliente")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("recusa quando a sugestão está incompleta", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(
      agendamento({
        clientId: "cliente",
        status: "aguardando_cliente",
        proposedDate: DATA,
        proposedStartTime: null,
        proposedEndTime: "10:30:00",
      })
    );

    await expect(caso.executar("a1", "aceitar", "cliente")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("aceita a sugestão movendo o agendamento para o horário proposto", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(
      agendamento({
        clientId: "cliente",
        status: "aguardando_cliente",
        proposedDate: DATA,
        proposedStartTime: "10:00:00",
        proposedEndTime: "10:30:00",
      })
    );
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "agendado" }));

    await caso.executar("a1", "aceitar", "cliente");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", {
      status: "agendado",
      date: DATA,
      startTime: "10:00:00",
      endTime: "10:30:00",
      proposedDate: null,
      proposedStartTime: null,
      proposedEndTime: null,
    });
  });

  it("recusar a sugestão cancela o pedido e limpa a proposta", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(
      agendamento({
        clientId: "cliente",
        status: "aguardando_cliente",
        proposedDate: DATA,
        proposedStartTime: "10:00:00",
        proposedEndTime: "10:30:00",
      })
    );
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "cancelado" }));

    await caso.executar("a1", "recusar", "cliente");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", {
      status: "cancelado",
      proposedDate: null,
      proposedStartTime: null,
      proposedEndTime: null,
    });
  });
});

describe("SugerirHorarioUseCase", () => {
  const montar = () => {
    const agendamentos = criarAgendamentoRepo();
    const profissionais = criarProfissionalRepo();
    const barbearias = criarBarbeariaRepo();
    // Barbearia aprovada por padrão: sugerir horário só vale nela (issue #47).
    barbearias.buscarPorId.mockResolvedValue(barbearia());
    const servicos = criarServicoRepo();
    const horarios = criarBusinessHoursRepo();
    const bloqueio = criarVerificarBloqueio();
    return {
      agendamentos,
      profissionais,
      barbearias,
      servicos,
      horarios,
      bloqueio,
      caso: new SugerirHorarioUseCase(agendamentos, profissionais, barbearias, servicos, horarios, bloqueio),
    };
  };

  it("recusa quando o agendamento não existe", async () => {
    const { agendamentos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  });

  it("recusa quem não tem vínculo com o agendamento", async () => {
    const { agendamentos, profissionais, barbearias, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento());
    profissionais.buscarPorIdGlobal.mockResolvedValue(null);
    barbearias.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", DATA, "10:00", "estranho")).rejects.toMatchObject({
      statusCode: 403,
      code: "UNAUTHORIZED",
    });
  });

  it("recusa sugerir horário para um pedido já respondido", async () => {
    const { agendamentos, profissionais, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "agendado" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_STATUS",
    });
  });

  it("recusa quando o serviço do pedido não existe", async () => {
    const { agendamentos, profissionais, servicos, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(null);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 404,
      code: "SERVICE_NOT_FOUND",
    });
  });

  it("recusa quando o dia não tem horário de funcionamento", async () => {
    const { agendamentos, profissionais, servicos, horarios, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([]);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 409,
      code: "SCHEDULE_CONFLICT",
    });
  });

  it("recusa quando o horário está fora do funcionamento", async () => {
    const { agendamentos, profissionais, servicos, horarios, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario({ openTime: "11:00" })]);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 409,
      code: "SCHEDULE_CONFLICT",
    });
  });

  it("recusa quando há conflito com outro agendamento", async () => {
    const { agendamentos, profissionais, servicos, horarios, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(true);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 409,
      code: "SCHEDULE_CONFLICT",
    });
  });

  it("recusa quando o profissional está indisponível", async () => {
    const { agendamentos, profissionais, servicos, horarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico());
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(true);

    await expect(caso.executar("a1", DATA, "10:00", "u-prof")).rejects.toMatchObject({
      statusCode: 409,
      code: "PROFESSIONAL_UNAVAILABLE",
    });
  });

  it("sugere o novo horário deixando o pedido aguardando o cliente", async () => {
    const { agendamentos, profissionais, servicos, horarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico({ durationMinutes: 30 }));
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "aguardando_cliente" }));

    await caso.executar("a1", DATA, "10:00", "u-prof");

    expect(agendamentos.existeConflito).toHaveBeenCalledWith("p1", DATA, "10:00", "10:30", "a1");
    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", {
      status: "aguardando_cliente",
      proposedDate: DATA,
      proposedStartTime: "10:00",
      proposedEndTime: "10:30",
    });
  });

  it("calcula o fim do horário mesmo quando a hora vem sem os minutos", async () => {
    const { agendamentos, profissionais, servicos, horarios, bloqueio, caso } = montar();
    agendamentos.buscarPorId.mockResolvedValue(agendamento({ status: "pendente" }));
    profissionais.buscarPorIdGlobal.mockResolvedValue(profissional({ userId: "u-prof" }));
    servicos.buscarPorId.mockResolvedValue(servico({ durationMinutes: 30 }));
    horarios.listarPorBarbeariaId.mockResolvedValue([horario()]);
    agendamentos.existeConflito.mockResolvedValue(false);
    bloqueio.executar.mockResolvedValue(false);
    agendamentos.atualizar.mockResolvedValue(agendamento({ status: "aguardando_cliente" }));

    await caso.executar("a1", DATA, "10", "u-prof");

    expect(agendamentos.atualizar).toHaveBeenCalledWith("a1", {
      status: "aguardando_cliente",
      proposedDate: DATA,
      proposedStartTime: "10",
      proposedEndTime: "10:30",
    });
  });
});
