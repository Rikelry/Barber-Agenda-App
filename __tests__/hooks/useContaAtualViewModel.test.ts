import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";

import { useContaAtualViewModel } from "@/viewmodel/useContaAtualViewModel";

import { agir, authFalso, SESSAO } from "../helpers/authFalso";

jest.mock("@/di/container", () => ({
  authUseCases: { getSession: () => null, onAccountChange: () => () => undefined },
}));

describe("useContaAtualViewModel", () => {
  it("usa o id do usuário da sessão como chave da conta", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue(SESSAO);
    const { result } = await renderHook(() => useContaAtualViewModel(auth));

    expect(result.current[0].accountKey).toBe("u1");
    expect(result.current[1]).toEqual({});
  });

  it("sem sessão a chave é 'sem-conta'", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue(null);
    const { result } = await renderHook(() => useContaAtualViewModel(auth));

    expect(result.current[0].accountKey).toBe("sem-conta");
  });

  it("ouve a troca de conta e atualiza a chave", async () => {
    const auth = authFalso();
    let ouvinte: (userId: string | null) => void = () => undefined;
    auth.onAccountChange.mockImplementation((callback) => {
      ouvinte = callback;
      return () => undefined;
    });
    const { result } = await renderHook(() => useContaAtualViewModel(auth));

    await agir(() => ouvinte("u9"));
    expect(result.current[0].accountKey).toBe("u9");

    await agir(() => ouvinte(null));
    expect(result.current[0].accountKey).toBe("sem-conta");
  });

  it("sem argumento usa o authUseCases do container (branch padrão)", async () => {
    const { result } = await renderHook(() => useContaAtualViewModel());
    expect(result.current[0].accountKey).toBe("sem-conta");
  });
});
