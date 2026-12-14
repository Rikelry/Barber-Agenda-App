import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import { DomainError } from "@/model/errors";
import type { IOwnerUseCases } from "@/usecase/iOwnerUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";
import { useFotoPortfolioViewModel } from "@/viewmodel/useFotoPortfolioViewModel";

import { agir, authFalso } from "../helpers/authFalso";

let mockParams: Record<string, string> = {};
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
jest.mock("expo-router", () => ({
  router: {
    back: (...a: unknown[]) => mockBack(...a),
    canGoBack: () => mockCanGoBack(),
    replace: (...a: unknown[]) => mockReplace(...a),
  },
  useLocalSearchParams: () => mockParams,
}));
jest.mock("@/di/container", () => ({ portfolioUseCases: {}, authUseCases: {}, ownerUseCases: {} }));

const FOTO: PortfolioPhoto = {
  id: "f1",
  professionalId: "p1",
  professionalName: "Zé",
  barbershopId: "b1",
  imageUrl: "https://img/f1.jpg",
  caption: "Degradê",
  serviceId: null,
  serviceName: null,
  featured: false,
  createdAt: new Date(),
};

const portfolio = () =>
  ({
    getPhoto: jest.fn(async () => FOTO),
    remove: jest.fn(async () => undefined),
    report: jest.fn(async () => undefined),
  }) as unknown as jest.Mocked<IPortfolioUseCases>;

const dono = (barbearias: string[]) =>
  ({
    listMyBarbershops: jest.fn(async () =>
      barbearias.map((id) => ({ barbershop: { id, name: id, address: "", phone: "", avatarUrl: null }, openNow: true })),
    ),
  }) as unknown as IOwnerUseCases;

beforeEach(() => {
  mockParams = { id: "f1", professionalId: "p1" };
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack.mockReturnValue(true);
});

describe("useFotoPortfolioViewModel", () => {
  it("foto de outra pessoa: mostra Denunciar, pede confirmação e envia a denúncia", async () => {
    const casos = portfolio();
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].canReport).toBe(true);
    expect(result.current[0].canRemove).toBe(false);

    await act(async () => {
      result.current[1].askReport();
    });
    expect(result.current[0].confirmingReport).toBe(true);
    await act(async () => {
      result.current[1].confirmReport();
    });
    await waitFor(() => expect(result.current[0].reported).toBe(true));
    expect(casos.report).toHaveBeenCalledWith("f1");
  });

  it("dono da barbearia da foto pode excluir (e não precisa denunciar)", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue({ ...auth.getSession()!, roles: ["cliente", "owner"] });
    const { result } = await renderHook(() => useFotoPortfolioViewModel(portfolio(), auth, dono(["b1"])));
    await waitFor(() => expect(result.current[0].canRemove).toBe(true));
    expect(result.current[0].canReport).toBe(false);
  });

  it("a própria foto (Meu portfólio) mostra só Excluir", async () => {
    mockParams = { id: "f1", professionalId: "p1", mine: "1" };
    const { result } = await renderHook(() => useFotoPortfolioViewModel(portfolio(), authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].canRemove).toBe(true);
    expect(result.current[0].canReport).toBe(false);
  });

  it("erro ao carregar mostra a mensagem e o retry recarrega", async () => {
    const casos = portfolio();
    casos.getPhoto.mockRejectedValueOnce(new DomainError("Sem conexão com o servidor.", "NETWORK"));
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));

    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Sem conexão com o servidor.");

    await agir(() => result.current[1].retry());
    await waitFor(() => expect(result.current[0].status).toBe("content"));
  });

  it("askRemove/dismissRemove e askReport/dismissReport alternam os diálogos", async () => {
    const { result } = await renderHook(() => useFotoPortfolioViewModel(portfolio(), authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].askRemove());
    expect(result.current[0].confirmingRemove).toBe(true);
    await agir(() => result.current[1].dismissRemove());
    expect(result.current[0].confirmingRemove).toBe(false);

    await agir(() => result.current[1].askReport());
    expect(result.current[0].confirmingReport).toBe(true);
    await agir(() => result.current[1].dismissReport());
    expect(result.current[0].confirmingReport).toBe(false);
  });

  it("confirmRemove exclui e volta pelo histórico", async () => {
    const casos = portfolio();
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].confirmRemove());
    await waitFor(() => expect(casos.remove).toHaveBeenCalledWith("f1"));
    expect(mockBack).toHaveBeenCalled();
  });

  it("confirmRemove com erro mostra a mensagem", async () => {
    const casos = portfolio();
    casos.remove.mockRejectedValueOnce(new DomainError("Não foi possível excluir.", "SERVER"));
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].confirmRemove());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Não foi possível excluir."));
    expect(mockBack).not.toHaveBeenCalled();
  });

  it("confirmRemove sem foto não faz nada", async () => {
    const casos = portfolio();
    casos.getPhoto.mockRejectedValueOnce(new Error("boom"));
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].photo).toBeNull();

    await agir(() => result.current[1].confirmRemove());
    expect(casos.remove).not.toHaveBeenCalled();
  });

  it("confirmReport com erro mostra a mensagem e limpa os flags", async () => {
    const casos = portfolio();
    casos.report.mockRejectedValueOnce(new DomainError("Falha ao denunciar.", "SERVER"));
    const { result } = await renderHook(() => useFotoPortfolioViewModel(casos, authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].askReport());
    await agir(() => result.current[1].confirmReport());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Falha ao denunciar."));
    expect(result.current[0].reporting).toBe(false);
    expect(result.current[0].confirmingReport).toBe(false);
    expect(result.current[0].reported).toBe(false);
  });

  it("goBack sem histórico volta para a Home", async () => {
    mockCanGoBack.mockReturnValue(false);
    const { result } = await renderHook(() => useFotoPortfolioViewModel(portfolio(), authFalso(), dono([])));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("dono cuja lista de barbearias falha não ganha o excluir (segue denunciando)", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue({ ...auth.getSession()!, roles: ["cliente", "owner"] });
    const donoQueFalha = {
      listMyBarbershops: jest.fn(async () => {
        throw new Error("sem conexão");
      }),
    } as unknown as IOwnerUseCases;
    const { result } = await renderHook(() => useFotoPortfolioViewModel(portfolio(), auth, donoQueFalha));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await waitFor(() => expect(result.current[0].canReport).toBe(true));
    expect(result.current[0].canRemove).toBe(false);
  });
});
