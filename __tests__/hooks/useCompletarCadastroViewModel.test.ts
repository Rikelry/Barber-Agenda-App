import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import { ValidationError } from "@/model/errors";
import type { IProfileUseCases } from "@/usecase/iProfileUseCases";
import { useCompletarCadastroViewModel } from "@/viewmodel/useCompletarCadastroViewModel";

import { agir, authFalso, SESSAO } from "../helpers/authFalso";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) } }));
jest.mock("@/di/container", () => ({ authUseCases: {}, profileUseCases: {} }));

const perfil = (): jest.Mocked<IProfileUseCases> => ({
  getProfile: jest.fn(async () => SESSAO.user),
  saveProfile: jest.fn(async () => SESSAO.user),
  completeProfile: jest.fn(async () => SESSAO.user),
  deleteAccount: jest.fn(async () => undefined),
});

beforeEach(() => {
  mockReplace.mockClear();
});

describe("useCompletarCadastroViewModel", () => {
  it("cliente: salva o celular, atualiza a sessão e vai para o Início", async () => {
    const auth = authFalso();
    auth.getSession.mockReturnValue({ ...SESSAO, user: { ...SESSAO.user, name: "Lucas Silva", phone: "" } });
    const casos = perfil();
    const { result } = await renderHook(() => useCompletarCadastroViewModel(auth, casos));
    expect(result.current[0].firstName).toBe("Lucas");
    expect(result.current[0].accountType).toBe("cliente");
    await agir(() => result.current[1].setPhone("(86) 99929-2905"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(casos.completeProfile).toHaveBeenCalledWith("Lucas Silva", "(86) 99929-2905");
    expect(auth.refreshSession).toHaveBeenCalled();
  });

  it("dono vai cadastrar a barbearia; erro de celular fica no campo; outra conta sai", async () => {
    const auth = authFalso();
    const casos = perfil();
    casos.completeProfile.mockRejectedValueOnce(new ValidationError({ phone: "Informe o celular com DDD." }));
    const { result } = await renderHook(() => useCompletarCadastroViewModel(auth, casos));
    await agir(() => result.current[1].setAccountType("dono"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].phoneError).toBe("Informe o celular com DDD."));
    expect(mockReplace).not.toHaveBeenCalled();
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/minhas-barbearias/nova"));
    await agir(() => result.current[1].useAnotherAccount());
    expect(auth.logout).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenLastCalledWith("/login");
  });
});
