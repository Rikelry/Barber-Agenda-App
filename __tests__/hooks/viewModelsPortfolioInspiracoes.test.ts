import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { InspirationGalleryItem } from "@/model/entities/highlight";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { Service } from "@/model/entities/service";
import { DomainError, ValidationError } from "@/model/errors";
import type { LocalFile } from "@/model/services/iApiService";
import type { IImagePickerService } from "@/model/services/iImagePickerService";
import type { IHomeUseCases } from "@/usecase/iHomeUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";
import type { IProfessionalUseCases } from "@/usecase/iProfessionalUseCases";

import { useInspiracoesViewModel } from "@/viewmodel/useInspiracoesViewModel";
import { useMeuPortfolioViewModel } from "@/viewmodel/useMeuPortfolioViewModel";
import { useNovaFotoViewModel } from "@/viewmodel/useNovaFotoViewModel";

let mockParams: Record<string, string> = {};
let mockPodeVoltar = true;
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    back: (...a: unknown[]) => mockBack(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    canGoBack: () => mockPodeVoltar,
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));

// Stubs usados apenas quando a ViewModel é chamada sem dependências (para cobrir os argumentos padrão).
jest.mock("@/di/container", () => ({
  portfolioUseCases: {
    listMine: () => Promise.resolve([]),
    listByBarbershop: () => Promise.resolve([]),
    listInspirations: () => Promise.resolve([]),
  },
  homeUseCases: {
    getServiceInspirationImages: () => Promise.resolve([]),
    buildInspirationGallery: () => [],
  },
  professionalUseCases: { getWorkplace: () => Promise.resolve({ services: [] }) },
  imagePicker: { pickImage: () => Promise.resolve(null) },
}));

// --- Fábricas de dados ---

const foto = (over: Partial<PortfolioPhoto> = {}): PortfolioPhoto => ({
  id: "f1",
  professionalId: "p1",
  professionalName: "Zé",
  barbershopId: "b1",
  imageUrl: "https://img/f1.jpg",
  caption: "Degradê",
  serviceId: null,
  serviceName: "Corte",
  featured: true,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  ...over,
});

const item = (over: Partial<InspirationGalleryItem> = {}): InspirationGalleryItem => ({
  id: "g1",
  imageUrl: "https://img/g1.jpg",
  caption: null,
  serviceName: null,
  professionalName: null,
  barbershopId: "b1",
  professionalId: null,
  categories: [],
  source: "service",
  ...over,
});

const servico = (over: Partial<Service> = {}): Service => ({
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes: 30,
  price: 40,
  imageUrl: null,
  ...over,
});

const arquivo: LocalFile = { uri: "file:///foto.jpg", name: "foto.jpg", mimeType: "image/jpeg" };

// --- Fábricas de dependências falsas ---

const portfolioFalso = (): jest.Mocked<IPortfolioUseCases> =>
  ({
    listMine: jest.fn(async () => []),
    listByProfessional: jest.fn(async () => []),
    listByBarbershop: jest.fn(async () => []),
    listInspirations: jest.fn(async () => []),
    getPhoto: jest.fn(),
    publish: jest.fn(),
    remove: jest.fn(),
    report: jest.fn(),
  }) as unknown as jest.Mocked<IPortfolioUseCases>;

const homeFalso = (): jest.Mocked<IHomeUseCases> =>
  ({
    getHighlights: jest.fn(async () => []),
    filterHighlights: jest.fn(() => []),
    getServiceInspirationImages: jest.fn(async () => []),
    buildInspirationGallery: jest.fn(() => []),
    buildInspirationCategories: jest.fn(() => []),
  }) as unknown as jest.Mocked<IHomeUseCases>;

const profissionalFalso = (services: Service[] = []): jest.Mocked<IProfessionalUseCases> =>
  ({ getWorkplace: jest.fn(async () => ({ services })) }) as unknown as jest.Mocked<IProfessionalUseCases>;

const pickerFalso = (): jest.Mocked<IImagePickerService> =>
  ({ pickImage: jest.fn(async () => null) }) as unknown as jest.Mocked<IImagePickerService>;

const erroDeDominio = () => new DomainError("Sem autorização", "UNAUTHORIZED");

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockPodeVoltar = true;
});

describe("useInspiracoesViewModel", () => {
  // Os fakes são criados uma única vez por teste: o viewmodel os usa como dependência do
  // useFocusEffect, então recriá-los a cada render causaria recarga infinita.
  const montar = () => {
    const portfolio = portfolioFalso();
    const home = homeFalso();
    return { portfolio, home, hook: () => useInspiracoesViewModel(portfolio, home) };
  };

  it("monta a galeria juntando portfólio e imagens de serviços", async () => {
    const { portfolio, home, hook } = montar();
    portfolio.listInspirations.mockResolvedValue([foto()]);
    home.getServiceInspirationImages.mockResolvedValue([item()]);
    home.buildInspirationGallery.mockReturnValue([item({ id: "g9" })]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(home.buildInspirationGallery).toHaveBeenCalledWith([foto()], [item()]);
    expect(result.current[0].title).toBe("Inspirações");
    expect(result.current[0].showCategoryFilter).toBe(true);
    expect(result.current[0].photos).toHaveLength(1);
  });

  it("mostra vazio quando a galeria não tem fotos", async () => {
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("empty"));
  });

  it("mostra a mensagem do domínio quando as duas fontes falham", async () => {
    const { portfolio, home, hook } = montar();
    portfolio.listInspirations.mockRejectedValue(erroDeDominio());
    home.getServiceInspirationImages.mockRejectedValue(erroDeDominio());

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Sem autorização");
  });

  it("usa mensagem padrão quando o erro é inesperado", async () => {
    const { portfolio, home, hook } = montar();
    portfolio.listInspirations.mockRejectedValue(new Error("boom"));
    home.getServiceInspirationImages.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("se só uma fonte falha, mostra o que veio da outra", async () => {
    const { portfolio, home, hook } = montar();
    portfolio.listInspirations.mockResolvedValue([foto()]);
    home.getServiceInspirationImages.mockRejectedValue(new Error("boom"));
    home.buildInspirationGallery.mockReturnValue([item()]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(home.buildInspirationGallery).toHaveBeenCalledWith([foto()], []);
  });

  it("com barbershopId mostra os trabalhos da equipe, sem filtro de categoria", async () => {
    mockParams = { barbershopId: "b1" };
    const { portfolio, hook } = montar();
    portfolio.listByBarbershop.mockResolvedValue([foto()]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(portfolio.listByBarbershop).toHaveBeenCalledWith("b1");
    expect(result.current[0].title).toBe("Trabalhos da equipe");
    expect(result.current[0].showCategoryFilter).toBe(false);
  });

  it("mostra a mensagem do domínio quando os trabalhos da barbearia falham", async () => {
    mockParams = { barbershopId: "b1" };
    const { portfolio, hook } = montar();
    portfolio.listByBarbershop.mockRejectedValue(erroDeDominio());

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Sem autorização");
  });

  it("usa o nome do serviço como legenda e zera profissional vazio", async () => {
    mockParams = { barbershopId: "b1" };
    const { portfolio, hook } = montar();
    portfolio.listByBarbershop.mockResolvedValue([foto({ caption: null, serviceName: "Corte", professionalName: "" })]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(result.current[0].photos[0].caption).toBe("Corte");
    expect(result.current[0].photos[0].professionalName).toBeNull();
  });

  it("filtra pela categoria vinda da rota", async () => {
    mockParams = { category: "barba" };
    const { home, hook } = montar();
    home.buildInspirationGallery.mockReturnValue([
      item({ id: "g1", categories: ["barba"] }),
      item({ id: "g2", categories: ["cabelo"] }),
    ]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(result.current[0].category).toBe("barba");
    expect(result.current[0].title).toBe("Inspirações · Barba");
    expect(result.current[0].photos.map((p) => p.id)).toEqual(["g1"]);
  });

  it("ignora categoria inválida na rota e mostra todas", async () => {
    mockParams = { category: "xpto" };
    const { home, hook } = montar();
    home.buildInspirationGallery.mockReturnValue([item({ id: "g1", categories: [] })]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(result.current[0].category).toBeNull();
    expect(result.current[0].photos).toHaveLength(1);
  });

  it("selectCategory passa a filtrar a lista", async () => {
    const { home, hook } = montar();
    home.buildInspirationGallery.mockReturnValue([
      item({ id: "g1", categories: ["cabelo"] }),
      item({ id: "g2", categories: ["barba"] }),
    ]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].photos).toHaveLength(2);

    await act(async () => {
      result.current[1].selectCategory("barba");
    });

    expect(result.current[0].photos.map((p) => p.id)).toEqual(["g2"]);
  });

  it("retry recarrega a galeria", async () => {
    const { portfolio, hook } = montar();
    portfolio.listInspirations.mockResolvedValue([foto()]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("empty"));

    await act(async () => {
      result.current[1].retry();
    });

    expect(portfolio.listInspirations).toHaveBeenCalledTimes(2);
  });

  it("abre a foto do portfólio quando ela tem profissional", async () => {
    const { home, hook } = montar();
    home.buildInspirationGallery.mockReturnValue([
      item({ id: "g1", source: "portfolio", professionalId: "p1", barbershopId: "b1" }),
    ]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await act(async () => {
      result.current[1].open(result.current[0].photos[0]);
    });

    expect(mockPush).toHaveBeenCalledWith({ pathname: "/portfolio/[id]", params: { id: "g1", professionalId: "p1" } });
  });

  it("abre a barbearia quando o item não é foto de portfólio", async () => {
    const { home, hook } = montar();
    home.buildInspirationGallery.mockReturnValue([item({ id: "g1", source: "service", barbershopId: "b9" })]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await act(async () => {
      result.current[1].open(result.current[0].photos[0]);
    });

    expect(mockPush).toHaveBeenCalledWith({ pathname: "/barbearia/[id]", params: { id: "b9" } });
  });

  it("goBack volta quando há histórico", async () => {
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it("goBack substitui pela raiz quando não há histórico", async () => {
    mockPodeVoltar = false;
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("usa as dependências do contêiner quando não recebe nenhuma", async () => {
    const { result } = await renderHook(() => useInspiracoesViewModel());
    await waitFor(() => expect(result.current[0].status).toBe("empty"));
  });

  it("usa mensagem padrão quando os trabalhos da barbearia falham de forma inesperada", async () => {
    mockParams = { barbershopId: "b1" };
    const { portfolio, hook } = montar();
    portfolio.listByBarbershop.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("quando só os serviços respondem, monta a galeria com portfólio vazio", async () => {
    const { portfolio, home, hook } = montar();
    portfolio.listInspirations.mockRejectedValue(new Error("boom"));
    home.getServiceInspirationImages.mockResolvedValue([item()]);
    home.buildInspirationGallery.mockReturnValue([item()]);

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(home.buildInspirationGallery).toHaveBeenCalledWith([], [item()]);
  });
});

describe("useMeuPortfolioViewModel", () => {
  it("lista as minhas fotos", async () => {
    const casos = portfolioFalso();
    casos.listMine.mockResolvedValue([foto()]);

    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    expect(result.current[0].photos).toEqual([foto()]);
  });

  it("mostra a mensagem do domínio quando a lista falha", async () => {
    const casos = portfolioFalso();
    casos.listMine.mockRejectedValue(erroDeDominio());

    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Sem autorização");
  });

  it("usa mensagem padrão quando o erro é inesperado", async () => {
    const casos = portfolioFalso();
    casos.listMine.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));

    expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo.");
  });

  it("retry recarrega a lista", async () => {
    const casos = portfolioFalso();
    casos.listMine.mockResolvedValue([foto()]);

    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await act(async () => {
      result.current[1].retry();
    });

    expect(casos.listMine).toHaveBeenCalledTimes(2);
  });

  it("add abre a tela de nova foto", async () => {
    const casos = portfolioFalso();
    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await act(async () => {
      result.current[1].add();
    });
    expect(mockPush).toHaveBeenCalledWith("/portfolio/nova");
  });

  it("open abre a foto marcada como minha", async () => {
    const casos = portfolioFalso();
    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await act(async () => {
      result.current[1].open(foto({ id: "f7", professionalId: "p3" }));
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portfolio/[id]",
      params: { id: "f7", professionalId: "p3", mine: "1" },
    });
  });

  it("goBack volta quando há histórico", async () => {
    const casos = portfolioFalso();
    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it("goBack substitui pelo perfil quando não há histórico", async () => {
    mockPodeVoltar = false;
    const casos = portfolioFalso();
    const { result } = await renderHook(() => useMeuPortfolioViewModel(casos));
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockReplace).toHaveBeenCalledWith("/perfil");
  });

  it("usa as dependências do contêiner quando não recebe nenhuma", async () => {
    const { result } = await renderHook(() => useMeuPortfolioViewModel());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
  });
});

describe("useNovaFotoViewModel", () => {
  // Fakes criados uma única vez por teste (o useEffect depende do profissional).
  const montar = (services: Service[] = []) => {
    const casos = portfolioFalso();
    const profissional = profissionalFalso(services);
    const picker = pickerFalso();
    return { casos, profissional, picker, hook: () => useNovaFotoViewModel(casos, profissional, picker) };
  };

  it("carrega os serviços do local de trabalho", async () => {
    const { hook } = montar([servico()]);
    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].services).toHaveLength(1));
  });

  it("segue sem serviços quando o local de trabalho falha", async () => {
    const { profissional, hook } = montar();
    profissional.getWorkplace.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].services).toEqual([]));
  });

  it("escolher foto atualiza a uri e limpa o erro do campo", async () => {
    const { picker, hook } = montar();
    picker.pickImage.mockResolvedValue(arquivo);

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].pickPhoto();
    });

    expect(result.current[0].photoUri).toBe("file:///foto.jpg");
    expect(result.current[0].fieldErrors.photo).toBeUndefined();
  });

  it("não muda nada quando a pessoa desiste da galeria", async () => {
    const { picker, hook } = montar();
    picker.pickImage.mockResolvedValue(null);

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].pickPhoto();
    });

    expect(result.current[0].photoUri).toBeNull();
  });

  it("mostra mensagem quando não consegue abrir a galeria", async () => {
    const { picker, hook } = montar();
    picker.pickImage.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].pickPhoto();
    });

    expect(result.current[0].errorMessage).toBe("Não foi possível abrir a galeria.");
  });

  it("publica e volta quando dá certo", async () => {
    const { casos, hook } = montar();
    casos.publish.mockResolvedValue(foto());

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });

    await waitFor(() => expect(casos.publish).toHaveBeenCalled());
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it("marca os campos quando a validação falha", async () => {
    const { casos, hook } = montar();
    casos.publish.mockRejectedValue(new ValidationError({ caption: "Obrigatório" }));

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });

    await waitFor(() => expect(result.current[0].fieldErrors.caption).toBe("Obrigatório"));
    expect(result.current[0].errorMessage).toBeNull();
  });

  it("mostra a mensagem do domínio quando a publicação falha", async () => {
    const { casos, hook } = montar();
    casos.publish.mockRejectedValue(erroDeDominio());

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });

    await waitFor(() => expect(result.current[0].errorMessage).toBe("Sem autorização"));
  });

  it("usa mensagem padrão quando a publicação falha de forma inesperada", async () => {
    const { casos, hook } = montar();
    casos.publish.mockRejectedValue(new Error("boom"));

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });

    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));
  });

  it("não publica duas vezes enquanto está salvando", async () => {
    const { casos, hook } = montar();
    casos.publish.mockImplementation(() => new Promise<PortfolioPhoto>(() => {}));

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });
    await act(async () => {
      result.current[1].publish();
    });

    expect(casos.publish).toHaveBeenCalledTimes(1);
    expect(result.current[0].saving).toBe(true);
  });

  it("substitui pela lista do portfólio quando não há histórico", async () => {
    mockPodeVoltar = false;
    const { casos, hook } = montar();
    casos.publish.mockResolvedValue(foto());

    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].publish();
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/portfolio"));
  });

  it("mantém e limpa os campos do formulário", async () => {
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await waitFor(() => expect(result.current[0].services).toEqual([]));

    await act(async () => {
      result.current[1].setCaption("Degradê");
    });
    expect(result.current[0].form.caption).toBe("Degradê");

    await act(async () => {
      result.current[1].toggleService("s1");
    });
    expect(result.current[0].form.serviceId).toBe("s1");

    await act(async () => {
      result.current[1].toggleService("s1");
    });
    expect(result.current[0].form.serviceId).toBeNull();

    await act(async () => {
      result.current[1].setFeatured(false);
    });
    expect(result.current[0].form.featured).toBe(false);

    await act(async () => {
      result.current[1].setConsent(true);
    });
    expect(result.current[0].form.consent).toBe(true);
    expect(result.current[0].fieldErrors.consent).toBeUndefined();
  });

  it("goBack volta quando há histórico", async () => {
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it("goBack substitui pela lista do portfólio quando não há histórico", async () => {
    mockPodeVoltar = false;
    const { hook } = montar();
    const { result } = await renderHook(hook);
    await act(async () => {
      result.current[1].goBack();
    });
    expect(mockReplace).toHaveBeenCalledWith("/portfolio");
  });

  it("usa as dependências do contêiner quando não recebe nenhuma", async () => {
    const { result } = await renderHook(() => useNovaFotoViewModel());
    await waitFor(() => expect(result.current[0].services).toEqual([]));
  });
});
