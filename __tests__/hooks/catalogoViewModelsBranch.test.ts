import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import type { Barbershop, BarbershopForReview } from "@/model/entities/barbershop";
import type { BarbershopHighlight } from "@/model/entities/highlight";
import type { BarbershopReport } from "@/model/entities/moderation";
import type { Professional } from "@/model/entities/professional";
import type { UserRole } from "@/model/entities/session";
import type { User } from "@/model/entities/user";
import { DomainError, ValidationError } from "@/model/errors";
import type { IAgendaUseCases } from "@/usecase/iAgendaUseCases";
import type { IAuthUseCases, AccountOption } from "@/usecase/iAuthUseCases";
import type { IBarbershopUseCases } from "@/usecase/iBarbershopUseCases";
import type { IHomeUseCases } from "@/usecase/iHomeUseCases";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import type { INotificationUseCases } from "@/usecase/iNotificationUseCases";
import type { IOwnerUseCases } from "@/usecase/iOwnerUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";
import type { IProfileUseCases } from "@/usecase/iProfileUseCases";
import { useCompletarCadastroViewModel } from "@/viewmodel/useCompletarCadastroViewModel";
import { useDetalheBarbeariaViewModel } from "@/viewmodel/useDetalheBarbeariaViewModel";
import { useEditarBarbeariaViewModel } from "@/viewmodel/useEditarBarbeariaViewModel";
import { useGestaoViewModel } from "@/viewmodel/useGestaoViewModel";
import { useHomeViewModel } from "@/viewmodel/useHomeViewModel";
import { useLoginViewModel } from "@/viewmodel/useLoginViewModel";
import { useModeracaoViewModel } from "@/viewmodel/useModeracaoViewModel";
import { usePerfilViewModel } from "@/viewmodel/usePerfilViewModel";
import { useProfissionaisBarbeariaViewModel } from "@/viewmodel/useProfissionaisBarbeariaViewModel";
import { useRedefinirSenhaViewModel } from "@/viewmodel/useRedefinirSenhaViewModel";

import { agir, authFalso } from "../helpers/authFalso";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockNavigate = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: Record<string, string> = {};
let mockCanGoBack = true;
jest.mock("expo-router", () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    back: (...a: unknown[]) => mockBack(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
    dismissTo: (...a: unknown[]) => mockDismissTo(...a),
    canGoBack: () => mockCanGoBack,
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));
jest.mock("@/di/container", () => ({
  authUseCases: {},
  barbershopUseCases: {},
  profileUseCases: {},
  moderationUseCases: {},
  ownerUseCases: {},
  notificationUseCases: {},
  mapsService: {},
  portfolioUseCases: {},
  agendaUseCases: {},
  homeUseCases: {},
  appointmentUseCases: {},
  imagePicker: {},
}));

const USUARIO: User = {
  id: "u1",
  name: "Felipe Albuquerque",
  phone: "11987654321",
  email: "f@mail.com",
  avatarUrl: null,
  memberSince: new Date(2024, 0, 1),
};
const BARBEARIA: Barbershop = { id: "b1", name: "Central", address: "Rua A", phone: "86999990000", avatarUrl: null };
const BARBEIRO: Professional = {
  id: "p1",
  barbershopId: "b1",
  name: "Zé",
  email: "ze@mail.com",
  phone: "86988880000",
  specialty: "Degradê",
  avatarUrl: null,
};

const adiar = <T,>() => {
  let resolver!: (v: T) => void;
  let rejeitar!: (e: unknown) => void;
  const promessa = new Promise<T>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
};

const notifFalso = (): jest.Mocked<INotificationUseCases> => ({
  requestPermission: jest.fn(async () => true),
  syncAppointmentReminders: jest.fn(async () => undefined),
  clearReminders: jest.fn(async () => undefined),
});

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockBack.mockClear();
  mockNavigate.mockClear();
  mockDismissTo.mockClear();
  mockParams = {};
  mockCanGoBack = true;
});

// ─────────────────────────────────────────────────────────────────────────────
// usePerfilViewModel
// ─────────────────────────────────────────────────────────────────────────────
const perfilCasos = (): jest.Mocked<IProfileUseCases> => ({
  getProfile: jest.fn(async () => USUARIO),
  saveProfile: jest.fn(async () => USUARIO),
  completeProfile: jest.fn(async () => USUARIO),
  deleteAccount: jest.fn(async () => undefined),
});
const perfilAuth = (roles: UserRole[] = []): jest.Mocked<IAuthUseCases> => {
  const auth = authFalso();
  auth.getSession.mockReturnValue({ token: "t", user: USUARIO, roles });
  return auth;
};
const donoLista = (fn: jest.Mock): IOwnerUseCases => ({ listMyBarbershops: fn } as unknown as IOwnerUseCases);
const CONTAS: AccountOption[] = [
  { userId: "u1", name: "Lucas", email: "l@mail.com", avatarUrl: null, active: true, needsLogin: false },
  { userId: "u2", name: "Ana", email: "ana@mail.com", avatarUrl: null, active: false, needsLogin: false },
  { userId: "u3", name: "Bia", email: "bia@mail.com", avatarUrl: null, active: false, needsLogin: true },
];

describe("usePerfilViewModel — ramos", () => {
  it("erro ao carregar mostra a mensagem e o retry recarrega", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    casos.getProfile.mockRejectedValueOnce(new DomainError("Sem conexão.", "NETWORK"));
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Sem conexão.");

    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].user?.name).toBe("Felipe Albuquerque");
  });

  it("erro inesperado no carregar usa a mensagem genérica", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    casos.getProfile.mockRejectedValueOnce(new Error("boom"));
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("dono sem barbearias e erro ao listar deixam a seção sem cartão", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth(["owner"]);
    const donoVazio = donoLista(jest.fn(async () => []));
    const semBarbearias = await renderHook(() => usePerfilViewModel(casos, auth, donoVazio));
    await waitFor(() => expect(semBarbearias.result.current[0].status).toBe("content"));
    expect(semBarbearias.result.current[0].barbershop).toBeNull();
    expect(semBarbearias.result.current[0].otherBarbershops).toBe(0);

    const donoComErro = donoLista(jest.fn(async () => Promise.reject(new Error("x"))));
    const comErro = await renderHook(() => usePerfilViewModel(casos, auth, donoComErro));
    await waitFor(() => expect(comErro.result.current[0].status).toBe("content"));
    await waitFor(() => expect(comErro.result.current[0].barbershop).toBeNull());
  });

  it("dono com três barbearias conta duas outras; papéis atualizam ao decorrer da sessão", async () => {
    const casos = perfilCasos();
    const dono = donoLista(
      jest.fn(async () => [
        { barbershop: { ...BARBEARIA, id: "b1" }, openNow: true },
        { barbershop: { ...BARBEARIA, id: "b2" }, openNow: false },
        { barbershop: { ...BARBEARIA, id: "b3" }, openNow: true },
      ]),
    );
    const auth = perfilAuth(["owner"]);
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, dono));
    await waitFor(() => expect(result.current[0].barbershop?.id).toBe("b1"));
    expect(result.current[0].otherBarbershops).toBe(2);

    // Papéis mudam entre a montagem e o foco: a lista é reconstruída.
    const casos2 = perfilCasos();
    const auth2 = authFalso();
    auth2.getSession
      .mockReturnValueOnce({ token: "t", user: USUARIO, roles: ["cliente"] })
      .mockReturnValue({ token: "t", user: USUARIO, roles: ["owner", "admin"] });
    const dono2 = donoLista(jest.fn(async () => []));
    const { result: trocou } = await renderHook(() => usePerfilViewModel(casos2, auth2, dono2));
    await waitFor(() => expect(trocou.current[0].roles).toEqual(["owner", "admin"]));
    expect(trocou.current[0].isOwner).toBe(true);
    expect(trocou.current[0].isAdmin).toBe(true);
    expect(trocou.current[0].isProfessional).toBe(false);
  });

  it("salvar: erro de domínio e erro inesperado; guarda enquanto salva", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    casos.saveProfile
      .mockRejectedValueOnce(new DomainError("Sem servidor.", "SERVER"))
      .mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].save());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Sem servidor."));
    await agir(() => result.current[1].save());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));

    // Enquanto salva, um segundo toque é ignorado.
    const adiado = adiar<User>();
    casos.saveProfile.mockImplementationOnce(() => adiado.promessa);
    await agir(() => result.current[1].save());
    await agir(() => result.current[1].save());
    expect(casos.saveProfile).toHaveBeenCalledTimes(3);
    await agir(() => adiado.resolver(USUARIO));
  });

  it("sair com erro do signOut volta para o login", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    auth.signOut.mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, undefined, notifFalso()));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].logout());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
  });

  it("troca de conta: ativa apenas fecha, conta ocupada é ignorada e erro de token pede reentrada", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    auth.listAccounts.mockResolvedValue(CONTAS);
    const notif = notifFalso();
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, undefined, notif));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openAccounts());
    await waitFor(() => expect(result.current[0].accounts).toHaveLength(3));

    // Conta em uso: só fecha a folha.
    await agir(() => result.current[1].selectAccount(CONTAS[0]!));
    expect(result.current[0].accountsOpen).toBe(false);
    expect(auth.switchAccount).not.toHaveBeenCalled();

    // Conta ocupada (troca em andamento): o segundo toque é ignorado.
    const adiado = adiar<never>();
    auth.switchAccount.mockImplementationOnce(() => adiado.promessa as never);
    await agir(() => result.current[1].openAccounts());
    await agir(() => result.current[1].selectAccount(CONTAS[1]!));
    expect(result.current[0].busyAccountId).toBe("u2");
    await agir(() => result.current[1].selectAccount(CONTAS[2]!));
    expect(mockPush).not.toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1", email: "bia@mail.com" } });
    await agir(() => adiado.resolver(undefined as never));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));

    // Token recusado: continua na conta atual e pede para entrar de novo nela.
    auth.switchAccount.mockRejectedValueOnce(new DomainError("A sessão expirou.", "REAUTH_REQUIRED"));
    await agir(() => result.current[1].selectAccount(CONTAS[1]!));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1", email: "ana@mail.com" } }),
    );
    expect(notif.syncAppointmentReminders).toHaveBeenCalled();
  });

  it("erro genérico na troca fica na folha; erro ao listar contas também", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    auth.listAccounts.mockResolvedValue(CONTAS);
    auth.switchAccount.mockRejectedValueOnce(new Error("x"));
    const notif = notifFalso();
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, undefined, notif));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].selectAccount(CONTAS[1]!));
    await waitFor(() => expect(result.current[0].accountsError).toBe("Erro inesperado. Tente de novo."));

    auth.listAccounts.mockRejectedValueOnce(new DomainError("Sem rede.", "NETWORK"));
    await agir(() => result.current[1].openAccounts());
    await waitFor(() => expect(result.current[0].accountsError).toBe("Sem rede."));
  });

  it("remover conta: sucesso recarrega, ativa é ignorada e erro fica na folha", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    auth.listAccounts.mockResolvedValue(CONTAS);
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    // Conta ativa não é removida.
    await agir(() => result.current[1].removeAccount(CONTAS[0]!));
    expect(auth.removeAccount).not.toHaveBeenCalled();

    await agir(() => result.current[1].removeAccount(CONTAS[1]!));
    expect(auth.removeAccount).toHaveBeenCalledWith("u2");
    await waitFor(() => expect(auth.listAccounts).toHaveBeenCalled());

    auth.removeAccount.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].removeAccount(CONTAS[2]!));
    await waitFor(() => expect(result.current[0].accountsError).toBe("Erro inesperado. Tente de novo."));
  });

  it("excluir conta ignora enquanto excluí", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    const adiado = adiar<void>();
    casos.deleteAccount.mockImplementationOnce(() => adiado.promessa);
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, undefined, notifFalso()));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].deleteAccount());
    expect(result.current[0].deleting).toBe(true);
    await agir(() => result.current[1].deleteAccount());
    expect(casos.deleteAccount).toHaveBeenCalledTimes(1);
    await agir(() => adiado.resolver(undefined));
  });

  it("seções sem barbearia não navegam; com barbearia navegam; Voltar respeita o histórico", async () => {
    const casos = perfilCasos();
    // Sem barbearia (não é dono): openBarbershop não navega.
    const authSemDono = perfilAuth();
    const semDono = await renderHook(() => usePerfilViewModel(casos, authSemDono));
    await waitFor(() => expect(semDono.result.current[0].status).toBe("content"));
    expect(semDono.result.current[0].isOwner).toBe(false);
    await agir(() => semDono.result.current[1].openBarbershop());
    expect(mockPush).not.toHaveBeenCalled();
    expect(semDono.result.current[0].barbershop).toBeNull();

    // Com barbearia: navega para as seções e para a moderação.
    const dono = donoLista(jest.fn(async () => [{ barbershop: BARBEARIA, openNow: true }]));
    const authDono = perfilAuth(["owner"]);
    const comBarbearia = await renderHook(() => usePerfilViewModel(casos, authDono, dono));
    await waitFor(() => expect(comBarbearia.result.current[0].barbershop?.id).toBe("b1"));
    await agir(() => comBarbearia.result.current[1].openBarbershop());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/minhas-barbearias/[id]", params: { id: "b1" } });
    await agir(() => comBarbearia.result.current[1].openModeration());
    expect(mockPush).toHaveBeenCalledWith("/moderacao");

    // Voltar sem histórico vai para /perfil.
    mockCanGoBack = false;
    await agir(() => comBarbearia.result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/perfil");
    mockCanGoBack = true;
    await agir(() => comBarbearia.result.current[1].goBack());
    expect(mockBack).toHaveBeenCalled();
  });

  it("abrir/fechar folha, adicionar conta e limpar a mensagem de sucesso", async () => {
    const casos = perfilCasos();
    const auth = perfilAuth();
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].openAccounts());
    expect(result.current[0].accountsOpen).toBe(true);
    expect(result.current[0].accountsError).toBeNull();
    await agir(() => result.current[1].closeAccounts());
    expect(result.current[0].accountsOpen).toBe(false);

    await agir(() => result.current[1].addAccount());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1" } });

    await agir(() => result.current[1].save());
    await waitFor(() => expect(result.current[0].successMessage).toBe("Alterações salvas."));
    await agir(() => result.current[1].setField("name", "Outro"));
    expect(result.current[0].successMessage).toBeNull();

    // Confirmações se cancelam mutuamente.
    await agir(() => result.current[1].askDelete());
    expect(result.current[0].confirmingDelete).toBe(true);
    await agir(() => result.current[1].askLogout());
    expect(result.current[0].confirmingLogout).toBe(true);
    expect(result.current[0].confirmingDelete).toBe(false);
    await agir(() => result.current[1].dismissLogout());
    expect(result.current[0].confirmingLogout).toBe(false);
    await agir(() => result.current[1].askDelete());
    await agir(() => result.current[1].dismissDelete());
    expect(result.current[0].confirmingDelete).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useDetalheBarbeariaViewModel
// ─────────────────────────────────────────────────────────────────────────────
const barbeariaCasos = (): jest.Mocked<IBarbershopUseCases> => ({
  listBarbershops: jest.fn(async () => [BARBEARIA]),
  getBarbershopDetail: jest.fn(async () => ({
    barbershop: BARBEARIA,
    services: [],
    professionals: [BARBEIRO],
    hoursToday: null,
    openNow: true,
  })),
  listBarbers: jest.fn(async () => [{ professional: BARBEIRO, barbershop: BARBEARIA }]),
  getBarberProfile: jest.fn(async () => ({ professional: BARBEIRO, barbershop: BARBEARIA, services: [] })),
  canReport: jest.fn(() => true),
  reportBarbershop: jest.fn(async () => undefined),
});
const portfolioVazio = (lista: jest.Mock = jest.fn(async () => [])) =>
  ({ listByBarbershop: lista } as unknown as IPortfolioUseCases);
const mapasFalso = () => ({ openAddress: jest.fn(async (_endereco: string) => undefined) });
const moderacaoFalsa = (admin: boolean): jest.Mocked<IModerationUseCases> =>
  ({
    canModerate: jest.fn(() => admin),
    availableSanctions: jest.fn(() => ["aviso", "bloqueio", "banimento"]),
    applySanction: jest.fn(async () => ({ ...BARBEARIA, moderationStatus: "bloqueada" })),
  }) as unknown as jest.Mocked<IModerationUseCases>;

describe("useDetalheBarbeariaViewModel — ramos", () => {
  it("tocar no topo antes de carregar não abre nada", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    const adiado = adiar<never>();
    const portfolio = portfolioVazio();
    const mapas = mapasFalso();
    const moderacao = moderacaoFalsa(false);
    casos.getBarbershopDetail.mockImplementationOnce(() => adiado.promessa as never);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    expect(result.current[0].detail).toBeNull();
    await agir(() => result.current[1].pressHeaderAction());
    expect(result.current[0].report.open).toBe(false);
    expect(result.current[0].sanction.target).toBeNull();
    await agir(() => adiado.resolver(undefined as never));
  });

  it("sem endereço o mapa não abre; lista de fotos que falha vira vazio", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    casos.getBarbershopDetail.mockResolvedValueOnce({
      barbershop: { ...BARBEARIA, address: "   " },
      services: [],
      professionals: [],
      hoursToday: null,
      openNow: false,
    });
    const portfolio = portfolioVazio(jest.fn(async () => Promise.reject(new Error("x"))));
    const mapas = mapasFalso();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].photos).toEqual([]);
    await agir(() => result.current[1].openMap());
    expect(mapas.openAddress).not.toHaveBeenCalled();
  });

  it("denúncia com erro inesperado mostra a genérica e não fecha enquanto envia", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    const adiado = adiar<void>();
    const portfolio = portfolioVazio();
    const mapas = mapasFalso();
    const moderacao = moderacaoFalsa(false);
    casos.reportBarbershop.mockImplementationOnce(() => adiado.promessa);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].pressHeaderAction());
    await agir(() => result.current[1].selectReportReason("outro"));
    await agir(() => result.current[1].submitReport());
    expect(result.current[0].report.sending).toBe(true);
    await agir(() => result.current[1].dismissReport());
    expect(result.current[0].report.open).toBe(true);
    await agir(() => adiado.rejeitar(new Error("x")));
    await waitFor(() => expect(result.current[0].report.reasonError).toBe("Erro inesperado. Tente de novo."));
    expect(result.current[0].report.sending).toBe(false);
  });

  it("recarregar depois do erro e Voltar sem histórico", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    casos.getBarbershopDetail.mockRejectedValueOnce(new DomainError("sumiu", "NOT_FOUND"));
    const portfolio = portfolioVazio();
    const mapas = mapasFalso();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("sumiu");
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    mockCanGoBack = false;
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("o administrador abre a moderação pelo topo e o dono não vê ação", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    const portfolioAdmin = portfolioVazio();
    const mapasAdmin = mapasFalso();
    const moderacaoAdmin = moderacaoFalsa(true);
    const { result } = await renderHook(() =>
      useDetalheBarbeariaViewModel(casos, portfolioAdmin, mapasAdmin, moderacaoAdmin),
    );
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].headerAction).toBe("moderate");
    await agir(() => result.current[1].pressHeaderAction());
    expect(result.current[0].sanction.target).toEqual({ id: "b1", name: "Central" });

    casos.canReport.mockReturnValue(false);
    const portfolioDono = portfolioVazio();
    const mapasDono = mapasFalso();
    const moderacaoDono = moderacaoFalsa(false);
    const dono = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolioDono, mapasDono, moderacaoDono));
    await waitFor(() => expect(dono.result.current[0].status).toBe("content"));
    expect(dono.result.current[0].headerAction).toBeNull();
    expect(dono.result.current[0].report.open).toBe(false);
  });

  it("abrir foto, ver todas e agendar ficam com os parâmetros certos", async () => {
    mockParams = { id: "b1" };
    const casos = barbeariaCasos();
    const portfolio = portfolioVazio();
    const mapas = mapasFalso();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() =>
      result.current[1].openPhoto({ id: "f1", professionalId: "p1", barbershopId: "b1" } as never),
    );
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/portfolio/[id]", params: { id: "f1", professionalId: "p1" } });
    await agir(() => result.current[1].openAllPhotos());
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/inspiracoes", params: { barbershopId: "b1" } });
    await agir(() => result.current[1].book("s1"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/agendamento/novo", params: { barbershopId: "b1", serviceId: "s1" } });
    await agir(() => result.current[1].dismissMessage());
    expect(result.current[0].message).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useModeracaoViewModel
// ─────────────────────────────────────────────────────────────────────────────
const revisao = (id: string): BarbershopForReview => ({
  barbershop: { id, name: `Barbearia ${id}`, address: "Rua A", phone: "86999990000", avatarUrl: null, moderationStatus: "pendente" },
  ownerName: "Zé",
  ownerEmail: "ze@mail.com",
  submittedAt: new Date(2026, 11, 7),
});
const denuncia = (id: string): BarbershopReport => ({
  id,
  barbershop: { ...BARBEARIA, moderationStatus: "aprovada" },
  guideline: "discurso_odio",
  description: null,
  reporterEmail: "c@mail.com",
  ownerName: "Zé",
  ownerEmail: "ze@mail.com",
  previousWarnings: 1,
  reportedAt: new Date(2026, 11, 10),
});
const moderacaoCasos = (admin = true): jest.Mocked<IModerationUseCases> => ({
  canModerate: jest.fn(() => admin),
  listPending: jest.fn(async () => [revisao("b1"), revisao("b2")]),
  approve: jest.fn(async () => undefined),
  reject: jest.fn(async () => undefined),
  listReports: jest.fn(async () => [denuncia("d1")]),
  dismissReport: jest.fn(async () => undefined),
  listSanctioned: jest.fn(async () => [{ barbershop: { ...BARBEARIA, moderationStatus: "bloqueada" }, ownerName: "Zé", ownerEmail: "ze@mail.com" }]),
  availableSanctions: jest.fn(() => ["aviso", "bloqueio", "banimento"]),
  applySanction: jest.fn(async () => ({ ...BARBEARIA, moderationStatus: "banida" })),
});

describe("useModeracaoViewModel — ramos", () => {
  it("erro ao carregar e o retry recarrega; guardas de não-admin e mesma aba", async () => {
    const casos = moderacaoCasos();
    casos.listPending.mockRejectedValueOnce(new DomainError("Sem conexão.", "NETWORK"));
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Sem conexão.");
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].setTab("analise"));
    expect(casos.listPending).toHaveBeenCalledTimes(2);

    const semAdmin = moderacaoCasos(false);
    const { result: naoAdmin } = await renderHook(() => useModeracaoViewModel(semAdmin));
    await agir(() => naoAdmin.current[1].retry());
    await agir(() => naoAdmin.current[1].setTab("denuncias"));
    expect(naoAdmin.current[0].tab).toBe("analise");
    expect(semAdmin.listPending).not.toHaveBeenCalled();
  });

  it("filas vazias viram estado vazio em cada aba", async () => {
    const casos = moderacaoCasos();
    casos.listPending.mockResolvedValueOnce([]);
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("empty"));

    casos.listReports.mockResolvedValueOnce([]);
    await agir(() => result.current[1].setTab("denuncias"));
    await waitFor(() => expect(result.current[0].status).toBe("empty"));

    casos.listSanctioned.mockResolvedValueOnce([]);
    await agir(() => result.current[1].setTab("bloqueadas"));
    await waitFor(() => expect(result.current[0].status).toBe("empty"));
  });

  it("a aba bloqueadas mostra as sancionadas", async () => {
    const casos = moderacaoCasos();
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].setTab("bloqueadas"));
    await waitFor(() => expect(result.current[0].sanctioned).toHaveLength(1));
  });

  it("aprovar com erro avisa e é ignorado enquanto decide", async () => {
    const casos = moderacaoCasos();
    const adiado = adiar<void>();
    casos.approve.mockImplementationOnce(() => adiado.promessa);
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].approve(result.current[0].items[0]!));
    await agir(() => result.current[1].approve(result.current[0].items[1]!));
    expect(casos.approve).toHaveBeenCalledTimes(1);
    await agir(() => adiado.rejeitar(new DomainError("Falhou.", "SERVER")));
    await waitFor(() => expect(result.current[0].message).toBe("Falhou."));
  });

  it("recusar: validação sem motivo usa a mensagem padrão e erro comum usa a genérica", async () => {
    const casos = moderacaoCasos();
    casos.reject.mockRejectedValueOnce(new ValidationError({}));
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].askReject(result.current[0].items[0]!));
    await agir(() => result.current[1].confirmReject());
    await waitFor(() => expect(result.current[0].reasonError).toBe("Confira os campos destacados."));

    casos.reject.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].setReason("Motivo"));
    await agir(() => result.current[1].confirmReject());
    await waitFor(() => expect(result.current[0].reasonError).toBe("Erro inesperado. Tente de novo."));
  });

  it("descartar denúncia com erro avisa; recusar fecha e ignora enquanto decide", async () => {
    const casos = moderacaoCasos();
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await agir(() => result.current[1].setTab("denuncias"));
    await waitFor(() => expect(result.current[0].reports).toHaveLength(1));
    casos.dismissReport.mockRejectedValueOnce(new DomainError("Não deu.", "SERVER"));
    await agir(() => result.current[1].discardReport(result.current[0].reports[0]!));
    await waitFor(() => expect(result.current[0].message).toBe("Não deu."));

    // Recusa: diálogo aberto e fechável.
    await agir(() => result.current[1].askReject(revisao("b9")));
    expect(result.current[0].rejecting).toEqual({ id: "b9", name: "Barbearia b9" });
    await agir(() => result.current[1].dismissReject());
    expect(result.current[0].rejecting).toBeNull();
  });

  it("Voltar sem histórico vai para o perfil", async () => {
    const casos = moderacaoCasos();
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    mockCanGoBack = false;
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/perfil");
  });

  it("abrir a barbearia e moderar a partir da lista", async () => {
    const casos = moderacaoCasos();
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openBarbershop("b1"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/barbearia/[id]", params: { id: "b1" } });
    await agir(() => result.current[1].moderate(BARBEARIA));
    expect(result.current[0].sanction.target).toEqual({ id: "b1", name: "Central" });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useProfissionaisBarbeariaViewModel
// ─────────────────────────────────────────────────────────────────────────────
const donoCompleto = (): jest.Mocked<IOwnerUseCases> => ({
  listMyBarbershops: jest.fn(async () => [{ barbershop: BARBEARIA, openNow: true }]),
  createBarbershop: jest.fn(async () => BARBEARIA),
  getBarbershopForm: jest.fn(async () => ({
    barbershop: BARBEARIA,
    form: { name: "Matriz", phone: "11955554444", cep: "", street: "Rua A", number: "1", complement: "", neighborhood: "Centro", city: "", state: "" },
  })),
  updateBarbershop: jest.fn(async () => BARBEARIA),
  getWeekHours: jest.fn(async () => []),
  saveWeekHours: jest.fn(async () => undefined),
  listProfessionals: jest.fn(async () => [BARBEIRO]),
  addProfessional: jest.fn(async () => BARBEIRO),
  canJoinAsProfessional: jest.fn(() => true),
  joinAsProfessional: jest.fn(async () => BARBEIRO),
  updateProfessional: jest.fn(async () => BARBEIRO),
  removeProfessional: jest.fn(async () => undefined),
  listServices: jest.fn(async () => []),
  addService: jest.fn(async () => ({} as never)),
  updateService: jest.fn(async () => ({} as never)),
});

describe("useProfissionaisBarbeariaViewModel — ramos", () => {
  it("erro ao carregar e o retry recarrega", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    dono.listProfessionals.mockRejectedValueOnce(new DomainError("Sem conexão.", "NETWORK"));
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Sem conexão.");
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
  });

  it("erro inesperado ao carregar usa a genérica", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    dono.listProfessionals.mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("cancelar sem edição não submete; editar usa a especialidade; salvar erros", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    // Sem formulário aberto o submit é ignorado.
    await agir(() => result.current[1].submit());
    expect(dono.addProfessional).not.toHaveBeenCalled();

    // Edição: especialidade preenchida e campos limpos.
    await agir(() => result.current[1].openEdit(BARBEIRO));
    expect(result.current[0].editing).toBe("p1");
    expect(result.current[0].form.specialty).toBe("Degradê");
    await agir(() => result.current[1].closeForm());
    expect(result.current[0].editing).toBeNull();

    // openEdit sem especialidade vira "".
    await agir(() => result.current[1].openEdit({ ...BARBEIRO, specialty: null }));
    expect(result.current[0].form.specialty).toBe("");

    // Erro de validação fica nos campos.
    dono.updateProfessional.mockRejectedValueOnce(new ValidationError({ name: "Informe o nome." }));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].fieldErrors.name).toBe("Informe o nome."));
    expect(dono.updateProfessional).toHaveBeenCalledWith("b1", "p1", expect.objectContaining({ specialty: "" }));

    // Erro inesperado no submit.
    dono.updateProfessional.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));
  });

  it("novo profissional: guarda enquanto salva e recarrega depois", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const adiado = adiar<never>();
    dono.addProfessional.mockImplementationOnce(() => adiado.promessa as never);
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openNew());
    await agir(() => result.current[1].submit());
    expect(result.current[0].saving).toBe(true);
    await agir(() => result.current[1].submit());
    expect(dono.addProfessional).toHaveBeenCalledTimes(1);
    await agir(() => adiado.resolver(BARBEIRO as never));
    await waitFor(() => expect(result.current[0].editing).toBeNull());
    expect(dono.listProfessionals).toHaveBeenCalledTimes(2);
  });

  it("remover: nome desconhecido fica nulo, erro no diálogo e guardas", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    // Sem alvo, confirmar não faz nada.
    await agir(() => result.current[1].confirmRemove());
    expect(dono.removeProfessional).not.toHaveBeenCalled();

    // Id sem profissional conhecido: o alvo é mantido, mas o nome fica nulo.
    await agir(() => result.current[1].askRemove("inexistente"));
    expect(result.current[0].confirmingRemoveName).toBeNull();
    await agir(() => result.current[1].dismissRemove());

    dono.removeProfessional.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].askRemove("p1"));
    await agir(() => result.current[1].confirmRemove());
    await waitFor(() => expect(result.current[0].removeError).toBe("Erro inesperado. Tente de novo."));
    await agir(() => result.current[1].dismissRemove());
    expect(result.current[0].confirmingRemoveId).toBeNull();
  });

  it("entrar na equipe: sucesso e erro; refreshSession que falha não impede", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const auth = { refreshSession: jest.fn(async () => null) } as unknown as IAuthUseCases;
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].canJoin).toBe(true);
    dono.canJoinAsProfessional.mockReturnValue(false);
    await agir(() => result.current[1].joinAsProfessional());
    await waitFor(() => expect(result.current[0].joinMessage).toContain("Você agora atende aqui"));
    expect(result.current[0].canJoin).toBe(false);

    // Erro ao entrar vira mensagem e o refreshSession não roda.
    dono.joinAsProfessional.mockRejectedValueOnce(new DomainError("Falhou.", "SERVER"));
    await agir(() => result.current[1].joinAsProfessional());
    await waitFor(() => expect(result.current[0].joinMessage).toBe("Falhou."));
  });

  it("Voltar sem histórico vai para a gestão e abrir minha agenda navega", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const { result } = await renderHook(() => useProfissionaisBarbeariaViewModel(dono));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openMyAgenda());
    expect(mockNavigate).toHaveBeenCalledWith("/gestao");
    mockCanGoBack = false;
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/gestao");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useEditarBarbeariaViewModel
// ─────────────────────────────────────────────────────────────────────────────
const seletorFalso = () => ({ pickImage: jest.fn(async () => ({ uri: "file:///logo.jpg", name: "logo.jpg", mimeType: "image/jpeg" })) });

describe("useEditarBarbeariaViewModel — ramos", () => {
  it("escolher o logo define a foto; escolha cancelada não muda", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    const picker = seletorFalso();
    const { result } = await renderHook(() => useEditarBarbeariaViewModel(dono, picker));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].pickLogo());
    await waitFor(() => expect(result.current[0].logoUri).toBe("file:///logo.jpg"));

    picker.pickImage.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].pickLogo());
    expect(result.current[0].logoUri).toBe("file:///logo.jpg");
  });

  it("erro ao carregar recupera no retry; Voltar sem histórico vai para a gestão", async () => {
    mockParams = { id: "b1" };
    const dono = donoCompleto();
    dono.getBarbershopForm.mockRejectedValueOnce(new DomainError("sumiu", "NOT_FOUND"));
    const picker = seletorFalso();
    const { result } = await renderHook(() => useEditarBarbeariaViewModel(dono, picker));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    mockCanGoBack = false;
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/gestao");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useGestaoViewModel
// ─────────────────────────────────────────────────────────────────────────────
const agendaFalso = (): jest.Mocked<IAgendaUseCases> => ({
  getOverview: jest.fn(async () => ({ requests: [], closed: false, day: [], markedDays: [] })),
  listWorkplaces: jest.fn(async () => []),
  approve: jest.fn(async () => undefined),
  reject: jest.fn(async () => undefined),
  getAvailableSlots: jest.fn(async () => []),
  propose: jest.fn(async () => undefined),
  start: jest.fn(async () => undefined),
  complete: jest.fn(async () => undefined),
  noShow: jest.fn(async () => undefined),
  cancel: jest.fn(async () => undefined),
});

describe("useGestaoViewModel — ramos", () => {
  it("erro ao listar barbearias e retryBarbershops recarrega", async () => {
    const dono = donoCompleto();
    dono.listMyBarbershops.mockRejectedValueOnce(new DomainError("Sem conexão.", "NETWORK"));
    const agenda = agendaFalso();
    const { result } = await renderHook(() => useGestaoViewModel(dono, agenda));
    await waitFor(() => expect(result.current[0].barbershopsStatus).toBe("error"));
    expect(result.current[0].barbershopsError).toBe("Sem conexão.");
    await agir(() => result.current[1].retryBarbershops());
    await waitFor(() => expect(result.current[0].barbershopsStatus).toBe("content"));
  });

  it("erro inesperado ao listar usa a genérica", async () => {
    const dono = donoCompleto();
    dono.listMyBarbershops.mockRejectedValueOnce(new Error("x"));
    const agenda = agendaFalso();
    const { result } = await renderHook(() => useGestaoViewModel(dono, agenda));
    await waitFor(() => expect(result.current[0].barbershopsStatus).toBe("error"));
    expect(result.current[0].barbershopsError).toBe("Erro inesperado. Tente de novo.");
  });

  it("mantém a escolhida se ela existir; senão volta à primeira", async () => {
    const dono = donoCompleto();
    dono.listMyBarbershops.mockResolvedValue([
      { barbershop: { ...BARBEARIA, id: "b1", name: "A" }, openNow: true },
      { barbershop: { ...BARBEARIA, id: "b2", name: "B" }, openNow: true },
    ]);
    const agenda = agendaFalso();
    const { result } = await renderHook(() => useGestaoViewModel(dono, agenda));
    await waitFor(() => expect(result.current[0].selectedBarbershopId).toBe("b1"));
    await agir(() => result.current[1].selectBarbershop("b2"));
    await agir(() => result.current[1].retryBarbershops());
    await waitFor(() => expect(result.current[0].selectedBarbershopId).toBe("b2"));

    dono.listMyBarbershops.mockResolvedValue([{ barbershop: { ...BARBEARIA, id: "b3" }, openNow: true }]);
    await agir(() => result.current[1].retryBarbershops());
    await waitFor(() => expect(result.current[0].selectedBarbershopId).toBe("b3"));

    await agir(() => result.current[1].editSelectedBarbershop());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/minhas-barbearias/[id]", params: { id: "b3" } });
  });

  it("sem barbearia não edita; cadastrar navega", async () => {
    const dono = donoCompleto();
    dono.listMyBarbershops.mockResolvedValue([]);
    const agenda = agendaFalso();
    const { result } = await renderHook(() => useGestaoViewModel(dono, agenda));
    await waitFor(() => expect(result.current[0].barbershopsStatus).toBe("empty"));
    expect(result.current[0].selectedBarbershopId).toBeNull();
    await agir(() => result.current[1].editSelectedBarbershop());
    expect(mockPush).not.toHaveBeenCalledWith({ pathname: "/minhas-barbearias/[id]", params: { id: expect.anything() } });
    await agir(() => result.current[1].createBarbershop());
    expect(mockPush).toHaveBeenCalledWith("/minhas-barbearias/nova");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useHomeViewModel
// ─────────────────────────────────────────────────────────────────────────────
const destaque = (id: string, cats: BarbershopHighlight["categories"]): BarbershopHighlight => ({
  id,
  name: id,
  location: "Bela Vista",
  rating: null,
  reviewCount: null,
  distanceKm: null,
  imageUrl: `https://img/${id}.jpg`,
  categories: cats,
  isOpen: true,
});
const homeCasos = (): jest.Mocked<IHomeUseCases> => ({
  getHighlights: jest.fn(async () => [destaque("b1", ["cabelo"])]),
  filterHighlights: jest.fn((lista: BarbershopHighlight[], categoria) =>
    lista.filter((h) => !categoria || h.categories.includes(categoria)),
  ),
  getServiceInspirationImages: jest.fn(async () => []),
  buildInspirationGallery: jest.fn(() => []),
  buildInspirationCategories: jest.fn(() => []),
});
const authHome = (): jest.Mocked<IAuthUseCases> => {
  const auth = authFalso();
  auth.restoreSession.mockResolvedValue({ token: "t", user: USUARIO, roles: ["cliente"] });
  return auth;
};
const portfolioHome = () => ({ listInspirations: jest.fn(async () => []) } as unknown as IPortfolioUseCases);
const agendaHome = (proximo: unknown = null) =>
  ({ getNextAppointment: jest.fn(async () => proximo) } as unknown as Parameters<typeof useHomeViewModel>[3]);

describe("useHomeViewModel — ramos", () => {
  it("conta sem telefone vai completar cadastro antes do Início", async () => {
    const auth = authHome();
    auth.needsProfileCompletion.mockReturnValue(true);
    const home = homeCasos();
    const portfolio = portfolioHome();
    const agenda = agendaHome();
    const notif = notifFalso();
    await renderHook(() => useHomeViewModel(home, auth, portfolio, agenda, notif));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/completar-cadastro"));
  });

  it("listas vazias ficam vazias e sem foto de agendamento", async () => {
    const home = homeCasos();
    home.getHighlights.mockResolvedValueOnce([]);
    const auth = authHome();
    const portfolio = portfolioHome();
    const agenda = agendaHome({ barbershopId: "zzz" });
    const notif = notifFalso();
    const { result } = await renderHook(() => useHomeViewModel(home, auth, portfolio, agenda, notif));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].highlights).toEqual([]);
    expect(result.current[0].nextAppointment).not.toBeNull();
    // Nenhum destaque corresponde à barbearia do agendamento.
    expect(result.current[0].nextAppointmentImageUrl).toBeNull();
    expect(result.current[0].inspirationCategories).toEqual([]);
  });

  it("abrir a inspiração navega para a foto", async () => {
    const home = homeCasos();
    const auth = authHome();
    const portfolio = portfolioHome();
    const agenda = agendaHome();
    const notif = notifFalso();
    const { result } = await renderHook(() => useHomeViewModel(home, auth, portfolio, agenda, notif));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openInspiration({ id: "f1", professionalId: "p1" } as never));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/portfolio/[id]", params: { id: "f1", professionalId: "p1" } });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useLoginViewModel
// ─────────────────────────────────────────────────────────────────────────────
describe("useLoginViewModel — ramos", () => {
  it("guarda submit enquanto carrega e resolve indo para o Início", async () => {
    const auth = authFalso();
    const adiado = adiar<never>();
    auth.login.mockImplementationOnce(() => adiado.promessa as never);
    const notif = notifFalso();
    const { result } = await renderHook(() => useLoginViewModel(auth, notif));
    await agir(() => result.current[1].expand());
    await agir(() => result.current[1].openEmail());
    await agir(() => result.current[1].submit());
    expect(result.current[0].loading).toBe(true);
    await agir(() => result.current[1].submit());
    expect(auth.login).toHaveBeenCalledTimes(1);
    // Enquanto carrega, recolher e voltar são ignorados.
    await agir(() => result.current[1].collapse());
    expect(result.current[0].mode).toBe("email");
    await agir(() => result.current[1].back());
    expect(result.current[0].mode).toBe("email");
    await agir(() => adiado.resolver(undefined as never));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  });

  it("cancelAdd sem histórico volta para o Início", async () => {
    const auth = authFalso();
    const notif = notifFalso();
    const { result } = await renderHook(() => useLoginViewModel(auth, notif));
    mockCanGoBack = false;
    await agir(() => result.current[1].cancelAdd());
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("adicionando conta sem e-mail abre nas opções", async () => {
    mockParams = { adicionar: "1" };
    const auth = authFalso();
    const notif = notifFalso();
    const { result } = await renderHook(() => useLoginViewModel(auth, notif));
    expect(result.current[0].adding).toBe(true);
    expect(result.current[0].mode).toBe("inicio");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useCompletarCadastroViewModel
// ─────────────────────────────────────────────────────────────────────────────
describe("useCompletarCadastroViewModel — ramos", () => {
  it("erro inesperado vira a genérica; validação sem telefone usa o nome", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue({ token: "t", user: { ...USUARIO, name: "Lucas" }, roles: ["cliente"] });
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    casos.completeProfile.mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => useCompletarCadastroViewModel(auth, casos));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));

    casos.completeProfile.mockRejectedValueOnce(new ValidationError({ name: "Informe seu nome." }));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].phoneError).toBe("Informe seu nome."));
  });

  it("sem sessão o primeiro nome fica vazio", async () => {
    const auth = authFalso();
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    const { result } = await renderHook(() => useCompletarCadastroViewModel(auth, casos));
    expect(result.current[0].firstName).toBe("");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// useRedefinirSenhaViewModel
// ─────────────────────────────────────────────────────────────────────────────
describe("useRedefinirSenhaViewModel — ramos", () => {
  it("sem token usa string vazia; validação fica nos campos; erro comum usa a genérica", async () => {
    mockParams = {};
    const auth = authFalso();
    auth.resetPassword.mockRejectedValueOnce(new ValidationError({ newPassword: "Fraca." }));
    const { result } = await renderHook(() => useRedefinirSenhaViewModel(auth));
    await agir(() => result.current[1].setField("newPassword", "abc"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].fieldErrors.newPassword).toBe("Fraca."));
    expect(auth.resetPassword).toHaveBeenCalledWith("", expect.objectContaining({ newPassword: "abc" }));

    auth.resetPassword.mockRejectedValueOnce(new Error("x"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));
  });

  it("guarda submit enquanto carrega", async () => {
    const auth = authFalso();
    const adiado = adiar<void>();
    auth.resetPassword.mockImplementationOnce(() => adiado.promessa);
    const { result } = await renderHook(() => useRedefinirSenhaViewModel(auth));
    await agir(() => result.current[1].submit());
    await agir(() => result.current[1].submit());
    expect(auth.resetPassword).toHaveBeenCalledTimes(1);
    await agir(() => adiado.resolver(undefined));
    await waitFor(() => expect(result.current[0].done).toBe(true));
  });
});
