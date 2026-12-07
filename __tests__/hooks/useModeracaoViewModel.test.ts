import { describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import type { BarbershopForReview } from "@/model/entities/barbershop";
import { DomainError, ValidationError } from "@/model/errors";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import { useModeracaoViewModel } from "@/viewmodel/useModeracaoViewModel";

import { agir } from "../helpers/authFalso";

jest.mock("expo-router", () => ({
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn(), push: jest.fn() },
}));
jest.mock("@/di/container", () => ({ moderationUseCases: {} }));

const item = (id: string): BarbershopForReview => ({
  barbershop: { id, name: `Barbearia ${id}`, address: "Rua A", phone: "86999990000", avatarUrl: null, moderationStatus: "pendente" },
  ownerName: "Zé",
  ownerEmail: "ze@mail.com",
  submittedAt: new Date(2026, 11, 7),
});

const casosFalsos = (admin = true): jest.Mocked<IModerationUseCases> => ({
  canModerate: jest.fn(() => admin),
  listPending: jest.fn(async () => [item("b1"), item("b2")]),
  approve: jest.fn(async () => undefined),
  reject: jest.fn(async () => undefined),
});

describe("useModeracaoViewModel", () => {
  it("quem não é admin vê o erro e a fila nem é pedida", async () => {
    const casos = casosFalsos(false);
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    expect(result.current[0].status).toBe("error");
    expect(result.current[0].errorMessage).toBe("Só administradores analisam barbearias.");
    expect(casos.listPending).not.toHaveBeenCalled();
  });

  it("aprovar tira da fila e avisa", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].approve(item("b1")));
    await waitFor(() => expect(result.current[0].items.map((i) => i.barbershop.id)).toEqual(["b2"]));
    expect(casos.approve).toHaveBeenCalledWith("b1");
    expect(result.current[0].message).toBe("Barbearia b1 foi aprovada e já aparece para os clientes.");
  });

  it("recusar: motivo vazio mostra o erro no diálogo; com motivo tira da fila", async () => {
    const casos = casosFalsos();
    casos.reject.mockRejectedValueOnce(new ValidationError({ reason: "Informe o motivo da recusa." }));
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));

    await agir(() => result.current[1].askReject(item("b2")));
    expect(result.current[0].rejecting).toEqual({ id: "b2", name: "Barbearia b2" });
    await agir(() => result.current[1].confirmReject());
    await waitFor(() => expect(result.current[0].reasonError).toBe("Informe o motivo da recusa."));
    expect(result.current[0].rejecting).not.toBeNull();

    await agir(() => result.current[1].setReason("Foto ofensiva"));
    expect(result.current[0].reasonError).toBeNull();
    await agir(() => result.current[1].confirmReject());
    await waitFor(() => expect(result.current[0].rejecting).toBeNull());
    expect(casos.reject).toHaveBeenLastCalledWith("b2", "Foto ofensiva");
    expect(result.current[0].items.map((i) => i.barbershop.id)).toEqual(["b1"]);
  });

  it("a fila vazia depois da última decisão vira o estado vazio", async () => {
    const casos = casosFalsos();
    casos.listPending.mockResolvedValueOnce([item("b1")]);
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await agir(() => result.current[1].approve(item("b1")));
    await waitFor(() => expect(result.current[0].status).toBe("empty"));
  });

  it("erro ao carregar mostra a mensagem do domínio", async () => {
    const casos = casosFalsos();
    casos.listPending.mockRejectedValueOnce(new DomainError("Sem conexão com o servidor.", "NETWORK"));
    const { result } = await renderHook(() => useModeracaoViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("error"));
    expect(result.current[0].errorMessage).toBe("Sem conexão com o servidor.");
  });
});
