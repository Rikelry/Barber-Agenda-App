import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { Barbershop } from "@/model/entities/barbershop";
import { DomainError, ValidationError } from "@/model/errors";
import type { Professional } from "@/model/entities/professional";
import type { IBarbershopUseCases } from "@/usecase/iBarbershopUseCases";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import { useBarbeirosViewModel } from "@/viewmodel/useBarbeirosViewModel";
import { useDetalheBarbeariaViewModel } from "@/viewmodel/useDetalheBarbeariaViewModel";
import { usePerfilBarbeiroViewModel } from "@/viewmodel/usePerfilBarbeiroViewModel";

import { agir } from "../helpers/authFalso";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockCanGoBack = true;
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    back: (...args: unknown[]) => mockBack(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    canGoBack: () => mockCanGoBack,
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));
jest.mock("@/di/container", () => ({
  barbershopUseCases: {},
  mapsService: { openAddress: async () => undefined },
  moderationUseCases: { canModerate: () => false },
  // Portfólio vazio: as telas só não mostram as fotos.
  portfolioUseCases: { listByBarbershop: async () => [], listByProfessional: async () => [], listInspirations: async () => [] },
}));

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

const casosFalsos = (): jest.Mocked<IBarbershopUseCases> => ({
  listBarbershops: jest.fn(async () => [BARBEARIA]),
  getBarbershopDetail: jest.fn(async () => ({ barbershop: BARBEARIA, services: [], professionals: [BARBEIRO], hoursToday: null, openNow: false })),
  listBarbers: jest.fn(async () => [{ professional: BARBEIRO, barbershop: BARBEARIA }]),
  getBarberProfile: jest.fn(async () => ({ professional: BARBEIRO, barbershop: BARBEARIA, services: [] })),
  canReport: jest.fn(() => true),
  reportBarbershop: jest.fn(async () => undefined),
});

const moderacaoFalsa = (admin: boolean): jest.Mocked<IModerationUseCases> =>
  ({
    canModerate: jest.fn(() => admin),
    availableSanctions: jest.fn(() => ["aviso", "bloqueio", "banimento"]),
    applySanction: jest.fn(async () => ({ ...BARBEARIA, moderationStatus: "bloqueada" })),
  }) as unknown as jest.Mocked<IModerationUseCases>;

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack = true;
  mockParams = {};
});

describe("useBarbeirosViewModel", () => {
  it("abre o perfil levando a barbearia junto", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => {
      result.current[1].openBarber(result.current[0].barbers[0]!);
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/barbeiro/[id]",
      params: { id: "p1", barbershopId: "b1" },
    });
  });

  it("erro de domínio mostra a mensagem do erro", async () => {
    const casos = casosFalsos();
    casos.listBarbers.mockRejectedValueOnce(new DomainError("msg", "SERVER"));
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("msg");
  });

  it("erro inesperado usa a mensagem genérica", async () => {
    const casos = casosFalsos();
    casos.listBarbers.mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("sem barbeiros fica no estado vazio", async () => {
    const casos = casosFalsos();
    casos.listBarbers.mockResolvedValueOnce([]);
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("empty"));
  });

  it("a busca é repassada para a API depois do atraso", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].setSearch("zé"));
    expect(result.current[0].search).toBe("zé");
    await waitFor(() => expect(casos.listBarbers).toHaveBeenCalledWith("zé"), { timeout: 1500 });
  });

  it("retry busca de novo com o termo atual", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useBarbeirosViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(casos.listBarbers).toHaveBeenCalledTimes(2));
    expect(casos.listBarbers).toHaveBeenLastCalledWith("");
  });
});

describe("useDetalheBarbeariaViewModel", () => {
  it("tocar no endereço abre a barbearia no app de mapas", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const mapas = { openAddress: jest.fn(async (_endereco: string) => undefined) };
    const portfolio = { listByBarbershop: async () => [] } as unknown as Parameters<typeof useDetalheBarbeariaViewModel>[1];
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => {
      result.current[1].openMap();
    });
    expect(mapas.openAddress).toHaveBeenCalledWith("Rua A");
  });

  it("carrega pelo id da rota e tenta de novo depois de um erro", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    casos.getBarbershopDetail.mockRejectedValueOnce(new Error("falhou"));
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");

    await act(async () => {
      result.current[1].retry();
    });
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(casos.getBarbershopDetail).toHaveBeenLastCalledWith("b1");
    expect(result.current[0].detail?.professionals).toEqual([BARBEIRO]);
  });

  it("escolher um profissional volta para os serviços e o Agendar já vai com ele", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => {
      result.current[1].setTab("profissionais");
    });
    await act(async () => {
      result.current[1].selectProfessional(BARBEIRO);
    });
    expect(result.current[0].tab).toBe("servicos");
    expect(result.current[0].selectedProfessional?.id).toBe("p1");
    await act(async () => {
      result.current[1].book("s1");
    });
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/agendamento/novo",
      params: { barbershopId: "b1", serviceId: "s1", professionalId: "p1" },
    });
    await act(async () => {
      result.current[1].clearProfessional();
    });
    await act(async () => {
      result.current[1].book("s1");
    });
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/agendamento/novo", params: { barbershopId: "b1", serviceId: "s1" } });
    await act(async () => {
      result.current[1].openAllPhotos();
    });
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/inspiracoes", params: { barbershopId: "b1" } });
  });
});

describe("usePerfilBarbeiroViewModel", () => {
  it("carrega o perfil e abre a barbearia", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(casos.getBarberProfile).toHaveBeenCalledWith("b1", "p1");
    await act(async () => {
      result.current[1].openBarbershop();
    });
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/barbearia/[id]", params: { id: "b1" } });
  });

  it("link sem a barbearia mostra erro sem chamar a API", async () => {
    mockParams = { id: "p1" };
    const casos = casosFalsos();
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    expect(result.current[0].status).toBe("error");
    expect(casos.getBarberProfile).not.toHaveBeenCalled();
  });

  it("erro de domínio e retry recupera o perfil", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    casos.getBarberProfile.mockRejectedValueOnce(new DomainError("falhou", "SERVER"));
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("falhou");
    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].profile?.professional.id).toBe("p1");
  });

  it("erro inesperado usa a mensagem genérica", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    casos.getBarberProfile.mockRejectedValueOnce(new Error("x"));
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("falha do portfólio não derruba a tela", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    const portfolio = {
      listByProfessional: jest.fn(async () => {
        throw new Error("x");
      }),
    } as unknown as Parameters<typeof usePerfilBarbeiroViewModel>[1];
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos, portfolio));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].photos).toEqual([]);
  });

  it("abre a foto do portfólio com o profissional", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].openPhoto("f1"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/portfolio/[id]", params: { id: "f1", professionalId: "p1" } });
  });

  it("Voltar usa o histórico quando existe", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    mockCanGoBack = true;
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].goBack());
    expect(mockBack).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("sem histórico, Voltar vai para o início", async () => {
    mockParams = { id: "p1", barbershopId: "b1" };
    const casos = casosFalsos();
    mockCanGoBack = false;
    const { result } = await renderHook(() => usePerfilBarbeiroViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/");
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe("useDetalheBarbeariaViewModel — denúncia e moderação (issue #47)", () => {
  const portfolio = { listByBarbershop: async () => [] } as unknown as Parameters<typeof useDetalheBarbeariaViewModel>[1];
  const mapas = { openAddress: async () => undefined };

  it("quem pode denunciar vê Denunciar; o dono não vê nada no topo", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].headerAction).toBe("report");

    casos.canReport.mockReturnValue(false);
    const dono = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(dono.result.current[0].status).toBe("content"));
    expect(dono.result.current[0].headerAction).toBeNull();
  });

  it("o campo de relato só aparece com Outro; enviar fecha, avisa e esconde o Denunciar", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await act(async () => result.current[1].pressHeaderAction());
    expect(result.current[0].report.open).toBe(true);
    await act(async () => result.current[1].selectReportReason("assedio"));
    expect(result.current[0].report.showDescription).toBe(false);
    await act(async () => result.current[1].selectReportReason("outro"));
    expect(result.current[0].report.showDescription).toBe(true);
    await act(async () => result.current[1].setReportDescription("Me ameaçaram"));

    await act(async () => result.current[1].submitReport());
    expect(casos.reportBarbershop).toHaveBeenCalledWith("b1", "outro", "Me ameaçaram");
    await waitFor(() => expect(result.current[0].report.open).toBe(false));
    expect(result.current[0].message).toBe("Denúncia enviada. A equipe do Barber Agenda vai analisar. Obrigado por avisar.");
    expect(result.current[0].headerAction).toBeNull();
  });

  it("erro de validação fica no diálogo, que continua aberto", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    casos.reportBarbershop.mockRejectedValueOnce(new ValidationError({ description: "Conte o que aconteceu." }));
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => result.current[1].pressHeaderAction());
    await act(async () => result.current[1].selectReportReason("outro"));
    await act(async () => result.current[1].submitReport());
    await waitFor(() => expect(result.current[0].report.descriptionError).toBe("Conte o que aconteceu."));
    expect(result.current[0].report.open).toBe(true);
    expect(result.current[0].report.sending).toBe(false);
  });

  it("o administrador vê Moderar e, ao bloquear, a situação da barbearia muda na tela", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const moderacao = moderacaoFalsa(true);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].headerAction).toBe("moderate");

    await act(async () => result.current[1].pressHeaderAction());
    expect(result.current[0].sanction.target).toEqual({ id: "b1", name: "Central" });
    expect(result.current[0].sanction.action).toBe("aviso");
    await act(async () => result.current[1].sanction.selectAction("bloqueio"));
    await act(async () => result.current[1].sanction.selectGuideline("fraude"));
    await act(async () => result.current[1].sanction.setMessage("Endereço falso"));
    await act(async () => result.current[1].sanction.confirm());

    expect(moderacao.applySanction).toHaveBeenCalledWith("b1", "bloqueio", "fraude", "Endereço falso");
    await waitFor(() => expect(result.current[0].sanction.target).toBeNull());
    expect(result.current[0].message).toBe("Central foi bloqueada.");
    expect(result.current[0].detail?.barbershop.moderationStatus).toBe("bloqueada");
  });

  it("barbearia bloqueada mostra a situação: o admin com texto próprio, o dono com o padrão", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    casos.canReport.mockReturnValue(false);
    const bloqueada = { ...BARBEARIA, moderationStatus: "bloqueada" as const, rejectionReason: "Barbearia falsa ou fraude. X" };
    casos.getBarbershopDetail.mockResolvedValue({ barbershop: bloqueada, services: [], professionals: [], hoursToday: null, openNow: false });

    const comoAdmin = moderacaoFalsa(true);
    const comoDono = moderacaoFalsa(false);
    const admin = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, comoAdmin));
    await waitFor(() => expect(admin.result.current[0].status).toBe("content"));
    expect(admin.result.current[0].moderationNotice).toEqual({
      status: "bloqueada",
      reason: "Barbearia falsa ou fraude. X",
      description: expect.stringContaining("escudo"),
    });

    const dono = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, comoDono));
    await waitFor(() => expect(dono.result.current[0].status).toBe("content"));
    expect(dono.result.current[0].moderationNotice).toMatchObject({ status: "bloqueada", description: undefined });
  });

  it("aprovada não mostra aviso de situação", async () => {
    mockParams = { id: "b1" };
    const casos = casosFalsos();
    const moderacao = moderacaoFalsa(false);
    const { result } = await renderHook(() => useDetalheBarbeariaViewModel(casos, portfolio, mapas, moderacao));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].moderationNotice).toBeNull();
  });
});

