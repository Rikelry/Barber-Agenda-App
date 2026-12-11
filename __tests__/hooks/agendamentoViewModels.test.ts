import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import type { Appointment } from "@/model/entities/appointment";
import type { Barbershop } from "@/model/entities/barbershop";
import type { Professional } from "@/model/entities/professional";
import type { Service } from "@/model/entities/service";
import { DomainError, ValidationError } from "@/model/errors";
import type { IAppointmentUseCases } from "@/usecase/iAppointmentUseCases";
import type { IBarbershopUseCases } from "@/usecase/iBarbershopUseCases";
import { useAgendamentosViewModel } from "@/viewmodel/useAgendamentosViewModel";
import { useNovoAgendamentoViewModel } from "@/viewmodel/useNovoAgendamentoViewModel";
import { abasDoPapel, useTabBarViewModel } from "@/viewmodel/useTabBarViewModel";

import { agir, authFalso, SESSAO } from "../helpers/authFalso";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockNavigate = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    dismissTo: (...a: unknown[]) => mockDismissTo(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
    canGoBack: () => true,
    back: jest.fn(),
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));
jest.mock("@/di/container", () => ({ appointmentUseCases: {}, barbershopUseCases: {},
  notificationUseCases: { requestPermission: async () => true, syncAppointmentReminders: async () => undefined, clearReminders: async () => undefined },
}));

const BARBEARIA: Barbershop = { id: "b1", name: "Don Corleone", address: "Rua A", phone: "11999990000", avatarUrl: null };
const pro = (id: string, name: string): Professional => ({ id, barbershopId: "b1", name, email: "", phone: "", specialty: null, avatarUrl: null });
const SERVICO: Service = { id: "s1", barbershopId: "b1", name: "Corte", description: null, durationMinutes: 40, price: 50, imageUrl: null };
const AGENDADO: Appointment = {
  id: "a1",
  barbershopId: "b1",
  barbershopName: "Don Corleone",
  professionalId: "p2",
  professionalName: "Lucas",
  serviceId: "s1",
  serviceName: "Corte",
  durationMinutes: 40,
  startsAt: new Date(2099, 0, 1, 15),
  endsAt: new Date(2099, 0, 1, 15, 40),
  status: "confirmed",
};

const barbeariasFalsas = (profissionais = [pro("p1", "Alessandro"), pro("p2", "Lucas")]): jest.Mocked<IBarbershopUseCases> => ({
  listBarbershops: jest.fn(async () => [BARBEARIA]),
  getBarbershopDetail: jest.fn(async () => ({ barbershop: BARBEARIA, services: [SERVICO], professionals: profissionais, hoursToday: null, openNow: false })),
  listBarbers: jest.fn(async () => []),
  canReport: jest.fn(() => true),
  reportBarbershop: jest.fn(async () => undefined),
  getBarberProfile: jest.fn(async () => {
    throw new Error("não usado");
  }),
});

const agendamentosFalsos = (): jest.Mocked<IAppointmentUseCases> => ({
  bookableProfessionals: jest.fn((lista) => lista),
  listMyAppointments: jest.fn(async () => ({ upcoming: [AGENDADO], history: [] })),
  getNextAppointment: jest.fn(async () => AGENDADO),
  getAvailableSlots: jest.fn(async () => ["09:00", "15:00"]),
  book: jest.fn(async () => AGENDADO),
  reschedule: jest.fn(async () => AGENDADO),
  cancel: jest.fn(async () => undefined),
  acceptProposal: jest.fn(async () => undefined),
  rejectProposal: jest.fn(async () => undefined),
});

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockDismissTo.mockClear();
  mockNavigate.mockClear();
  mockParams = {};
});

describe("useTabBarViewModel", () => {
  it("troca de aba com navigate e ignora a aba atual", async () => {
    const auth = authFalso();
    const { result } = await renderHook(() => useTabBarViewModel("inicio", auth));
    await agir(() => result.current[1].navigate("inicio"));
    await agir(() => result.current[1].navigate("agendas"));
    await agir(() => result.current[1].navigate("agenda"));
    await agir(() => result.current[1].navigate("gestao"));
    expect(mockNavigate.mock.calls).toEqual([["/agendamentos"], ["/agenda"], ["/gestao"]]);
  });

  it("mostra as abas do papel de quem entrou", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue({ ...SESSAO, roles: ["cliente", "profissional"] });
    const { result } = await renderHook(() => useTabBarViewModel("perfil", auth));
    expect(result.current[0].tabs).toEqual(["inicio", "agendas", "agenda", "perfil"]);
  });

  it("monta no máximo 5 abas para cada combinação de papéis", () => {
    expect(abasDoPapel(["cliente"])).toEqual(["inicio", "agendas", "perfil"]);
    expect(abasDoPapel(["cliente", "owner"])).toEqual(["inicio", "agendas", "gestao", "perfil"]);
    expect(abasDoPapel(["cliente", "profissional", "owner"])).toEqual(["inicio", "agendas", "gestao", "perfil"]);
  });
});

describe("useNovoAgendamentoViewModel", () => {
  it("passo 1 escolhe profissional e horário, revisão confirma e o sucesso abre os agendamentos", async () => {
    mockParams = { barbershopId: "b1", serviceId: "s1" };
    const agendamentos = agendamentosFalsos();
    const barbearias = barbeariasFalsas();
    const { result } = await renderHook(() => useNovoAgendamentoViewModel(agendamentos, barbearias));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].service?.name).toBe("Corte");
    expect(result.current[0].professionalId).toBeNull();
    expect(result.current[0].slotsStatus).toBe("idle");
    expect(result.current[0].week).toHaveLength(7);

    await agir(() => result.current[1].selectProfessional("p1"));
    await waitFor(() => expect(result.current[0].slotsStatus).toBe("content"));
    expect(agendamentos.getAvailableSlots).toHaveBeenCalledWith("b1", "p1", "s1", result.current[0].date);

    await agir(() => result.current[1].selectTime("15:00"));
    expect(result.current[0].endTime).toBe("15:40");
    await agir(() => result.current[1].review());
    expect(result.current[0].step).toBe("revisao");
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].step).toBe("sucesso"));
    expect(mockDismissTo).not.toHaveBeenCalled();
    await agir(() => result.current[1].openAppointments());
    expect(mockDismissTo).toHaveBeenCalledWith("/agendamentos");
    expect(agendamentos.book).toHaveBeenCalledWith({
      barbershopId: "b1",
      serviceId: "s1",
      professionalId: "p1",
      date: result.current[0].date,
      time: "15:00",
    });
  });

  it("o barbeiro não aparece na própria lista; se for o único, a tela avisa", async () => {
    mockParams = { barbershopId: "b1", serviceId: "s1", professionalId: "p1" };
    const agendamentos = agendamentosFalsos();
    // p1 é quem está logado.
    agendamentos.bookableProfessionals.mockImplementation((lista) => lista.filter((p) => p.id !== "p1"));
    const duas = barbeariasFalsas();
    const uma = barbeariasFalsas([pro("p1", "Alessandro")]);
    const { result } = await renderHook(() => useNovoAgendamentoViewModel(agendamentos, duas));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].professionals.map((p) => p.id)).toEqual(["p2"]);
    // Pedido direto para ele mesmo (link do perfil) cai no outro profissional, o único que sobrou.
    expect(result.current[0].professionalId).toBe("p2");

    const sozinho = await renderHook(() => useNovoAgendamentoViewModel(agendamentos, uma));
    await waitFor(() => expect(sozinho.result.current[0].status).toBe("error"));
    expect(sozinho.result.current[0].errorMessage).toContain("não pode agendar um horário com você mesmo");
  });

  it("com um profissional só ele já vem escolhido; erro de validação fica no campo", async () => {
    mockParams = { barbershopId: "b1", serviceId: "s1" };
    const agendamentos = agendamentosFalsos();
    agendamentos.book.mockRejectedValueOnce(new ValidationError({ time: "Escolha um horário." }));
    const barbearias = barbeariasFalsas([pro("p1", "Alessandro")]);
    const { result } = await renderHook(() => useNovoAgendamentoViewModel(agendamentos, barbearias));
    await waitFor(() => expect(result.current[0].slotsStatus).toBe("content"));
    expect(result.current[0].professionalId).toBe("p1");
    // Sem horário, a revisão não abre.
    await agir(() => result.current[1].review());
    expect(result.current[0].step).toBe("escolha");
    expect(result.current[0].fieldErrors.time).toBe("Escolha um horário.");
    // Erro do servidor na confirmação volta ao passo 1 com o aviso no campo.
    await agir(() => result.current[1].selectTime("15:00"));
    await agir(() => result.current[1].review());
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].fieldErrors.time).toBe("Escolha um horário."));
    expect(result.current[0].step).toBe("escolha");
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it("reagendar parte do agendamento existente e usa reschedule", async () => {
    mockParams = { appointmentId: "a1" };
    const agendamentos = agendamentosFalsos();
    const barbearias = barbeariasFalsas();
    const { result } = await renderHook(() => useNovoAgendamentoViewModel(agendamentos, barbearias));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].rescheduling?.id).toBe("a1");
    expect(result.current[0].professionalId).toBe("p2");
    await waitFor(() => expect(result.current[0].slotsStatus).toBe("content"));
    await agir(() => result.current[1].selectTime("09:00"));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(agendamentos.reschedule).toHaveBeenCalledWith(AGENDADO, result.current[0].date, "09:00"));
    expect(agendamentos.book).not.toHaveBeenCalled();
  });
});

describe("useAgendamentosViewModel", () => {
  it("cancela só depois de confirmar e recarrega; reagendar abre a tela com o id", async () => {
    const casos = agendamentosFalsos();
    const { result } = await renderHook(() => useAgendamentosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].appointments.upcoming).toHaveLength(1);

    await agir(() => result.current[1].askCancel("a1"));
    expect(result.current[0].confirmingCancelId).toBe("a1");
    expect(casos.cancel).not.toHaveBeenCalled();
    await agir(() => result.current[1].confirmCancel());
    await waitFor(() => expect(result.current[0].confirmingCancelId).toBeNull());
    expect(casos.cancel).toHaveBeenCalledWith("a1");
    expect(casos.listMyAppointments).toHaveBeenCalledTimes(2);

    await agir(() => result.current[1].reschedule(AGENDADO));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/agendamento/novo", params: { appointmentId: "a1" } });
  });

  it("\"Quer agendar outro?\" troca para a aba Início", async () => {
    const casos = agendamentosFalsos();
    const { result } = await renderHook(() => useAgendamentosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    mockNavigate.mockClear();
    await agir(() => result.current[1].findBarbershop());
    expect(mockNavigate).toHaveBeenCalledWith("/");
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it("erro ao carregar mostra a mensagem do domínio", async () => {
    const casos = agendamentosFalsos();
    casos.listMyAppointments.mockRejectedValueOnce(new DomainError("Entre na sua conta para continuar.", "UNAUTHORIZED"));
    const { result } = await renderHook(() => useAgendamentosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Entre na sua conta para continuar.");
  });
});
