import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { User } from "@/model/entities/user";
import { DomainError, ValidationError } from "@/model/errors";
import type { IProfileUseCases } from "@/usecase/iProfileUseCases";
import { usePerfilViewModel } from "@/viewmodel/usePerfilViewModel";

import { authFalso } from "../helpers/authFalso";

const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  router: { navigate: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a), push: (...a: unknown[]) => mockPush(...a) },
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));
jest.mock("@/di/container", () => ({ profileUseCases: {}, authUseCases: { getSession: () => null }, ownerUseCases: {},
  notificationUseCases: { requestPermission: async () => true, syncAppointmentReminders: async () => undefined, clearReminders: async () => undefined },
}));

const USUARIO: User = {
  id: "u1",
  name: "Felipe Albuquerque",
  phone: "11987654321",
  email: "felipe.alb@provedor.com",
  avatarUrl: null,
  memberSince: new Date(2024, 0, 15),
};

describe("usePerfilViewModel", () => {
  it("carrega o perfil com o telefone formatado e mostra erros por campo ao salvar", async () => {
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => {
        throw new ValidationError({ name: "Informe o nome completo." });
      }),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    const { result } = await renderHook(() => usePerfilViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].form.phone).toBe("(11) 98765-4321");

    await act(async () => {
      result.current[1].setField("name", "Fe");
    });
    await act(async () => {
      result.current[1].save();
    });
    await waitFor(() => expect(result.current[0].fieldErrors.name).toBe("Informe o nome completo."));
    expect(casos.saveProfile).toHaveBeenCalledWith(expect.objectContaining({ name: "Fe" }));
    expect(result.current[0].saving).toBe(false);
  });

  it("depois de salvar limpa as senhas e avisa", async () => {
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    const { result } = await renderHook(() => usePerfilViewModel(casos));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => {
      result.current[1].setField("newPassword", "novaSenha123");
    });
    await act(async () => {
      result.current[1].save();
    });
    await waitFor(() => expect(result.current[0].successMessage).toBe("Alterações salvas."));
    expect(result.current[0].form.newPassword).toBe("");
  });

  it("sair limpa a sessão e volta para o login; quem não é dono pode cadastrar barbearia", async () => {
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    const auth = authFalso();
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    expect(result.current[0].isOwner).toBe(false);
    await act(async () => {
      result.current[1].registerBarbershop();
    });
    expect(mockPush).toHaveBeenCalledWith("/minhas-barbearias/nova");
    await act(async () => {
      result.current[1].openPersonalData();
    });
    expect(mockPush).toHaveBeenCalledWith("/perfil/dados");
    // Sair pede confirmação antes.
    await act(async () => {
      result.current[1].askLogout();
    });
    expect(result.current[0].confirmingLogout).toBe(true);
    expect(auth.logout).not.toHaveBeenCalled();
    await act(async () => {
      result.current[1].logout();
    });
    expect(auth.logout).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("dono e profissional: mostra as seções pelos papéis reais e abre a gestão da barbearia", async () => {
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    const auth = authFalso();
    auth.getSession.mockReturnValue({ token: "t", user: USUARIO, roles: ["cliente", "profissional", "owner"] });
    const dono = {
      listMyBarbershops: jest.fn(async () => [
        { barbershop: { id: "b1", name: "Don Corleone", address: "Rua A", phone: "1", avatarUrl: null }, openNow: true },
        { barbershop: { id: "b2", name: "Vintage", address: "Rua B", phone: "1", avatarUrl: null }, openNow: false },
      ]),
    } as unknown as Parameters<typeof usePerfilViewModel>[2];
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth, dono));
    await waitFor(() => expect(result.current[0].barbershop?.id).toBe("b1"));
    expect(result.current[0].roles).toEqual(["cliente", "profissional", "owner"]);
    expect(result.current[0].isOwner && result.current[0].isProfessional).toBe(true);
    expect(result.current[0].otherBarbershops).toBe(1);
    await act(async () => {
      result.current[1].openBarbershop();
      result.current[1].openHours();
      result.current[1].openProfessionals();
      result.current[1].openServices();
      result.current[1].openWorkplace();
      result.current[1].openPortfolio();
    });
    expect(mockPush.mock.calls.slice(-6)).toEqual([
      [{ pathname: "/minhas-barbearias/[id]", params: { id: "b1" } }],
      [{ pathname: "/minhas-barbearias/[id]/horarios", params: { id: "b1" } }],
      [{ pathname: "/minhas-barbearias/[id]/profissionais", params: { id: "b1" } }],
      [{ pathname: "/minhas-barbearias/[id]/servicos", params: { id: "b1" } }],
      ["/meu-trabalho"],
      ["/portfolio"],
    ]);
  });

  it("excluir conta pede confirmação, exclui, limpa a sessão e volta para o login; erro fica na confirmação", async () => {
    const casos: jest.Mocked<IProfileUseCases> = {
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    };
    casos.deleteAccount.mockRejectedValueOnce(new DomainError("Sem conexão.", "NETWORK"));
    const auth = authFalso();
    const { result } = await renderHook(() => usePerfilViewModel(casos, auth));
    await waitFor(() => expect(result.current[0].status).toBe("content"));
    await act(async () => {
      result.current[1].askDelete();
    });
    expect(result.current[0].confirmingDelete).toBe(true);
    expect(casos.deleteAccount).not.toHaveBeenCalled();

    await act(async () => {
      result.current[1].deleteAccount();
    });
    await waitFor(() => expect(result.current[0].deleteError).toBe("Sem conexão."));
    expect(auth.logout).not.toHaveBeenCalled();

    await act(async () => {
      result.current[1].deleteAccount();
    });
    await waitFor(() => expect(auth.logout).toHaveBeenCalled());
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });
});
