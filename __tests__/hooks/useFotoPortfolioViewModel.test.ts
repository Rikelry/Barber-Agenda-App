import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { IOwnerUseCases } from "@/usecase/iOwnerUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";
import { useFotoPortfolioViewModel } from "@/viewmodel/useFotoPortfolioViewModel";

import { authFalso } from "../helpers/authFalso";

let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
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
});
