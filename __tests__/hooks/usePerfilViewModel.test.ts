import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { User } from "@/model/entities/user";
import { DomainError, ValidationError } from "@/model/errors";
import type { IProfileUseCases } from "@/usecase/iProfileUseCases";
import { usePerfilViewModel } from "@/viewmodel/usePerfilViewModel";

import { authFalso, SESSAO } from "../helpers/authFalso";

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockNavigate = jest.fn();
jest.mock("expo-router", () => ({
  router: { navigate: (...a: unknown[]) => mockNavigate(...a), replace: (...a: unknown[]) => mockReplace(...a), push: (...a: unknown[]) => mockPush(...a) },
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
    expect(auth.signOut).not.toHaveBeenCalled();
    await act(async () => {
      result.current[1].logout();
    });
    expect(auth.signOut).toHaveBeenCalled();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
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
    expect(auth.signOut).not.toHaveBeenCalled();

    await act(async () => {
      result.current[1].deleteAccount();
    });
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
  });

  describe("trocar de conta (issue #33)", () => {
    beforeEach(() => {
      mockPush.mockClear();
      mockReplace.mockClear();
      mockNavigate.mockClear();
    });
    const casos = (): jest.Mocked<IProfileUseCases> => ({
      getProfile: jest.fn(async () => USUARIO),
      saveProfile: jest.fn(async () => USUARIO),
      completeProfile: jest.fn(async () => USUARIO),
      deleteAccount: jest.fn(async () => undefined),
    });
    const CONTAS = [
      { userId: "u1", name: "Lucas", email: "l@mail.com", avatarUrl: null, active: true, needsLogin: false },
      { userId: "u2", name: "Ana", email: "ana@mail.com", avatarUrl: null, active: false, needsLogin: false },
      { userId: "u3", name: "Bia", email: "bia@mail.com", avatarUrl: null, active: false, needsLogin: true },
    ];

    it("abre a folha com as contas e troca para outra, indo ao Início", async () => {
      const auth = authFalso();
      auth.listAccounts.mockResolvedValue(CONTAS);
      const perfil = casos();
      const { result } = await renderHook(() => usePerfilViewModel(perfil, auth));
      await waitFor(() => expect(result.current[0].status).toBe("content"));
      await act(async () => {
        result.current[1].openAccounts();
      });
      await waitFor(() => expect(result.current[0].accounts).toHaveLength(3));
      expect(result.current[0].accountsOpen).toBe(true);

      await act(async () => {
        result.current[1].selectAccount(CONTAS[1]);
      });
      expect(auth.switchAccount).toHaveBeenCalledWith("u2");
      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
    });

    it("conta com sessão vencida abre a entrada com o e-mail dela", async () => {
      const auth = authFalso();
      const perfil = casos();
      const { result } = await renderHook(() => usePerfilViewModel(perfil, auth));
      await waitFor(() => expect(result.current[0].status).toBe("content"));
      await act(async () => {
        result.current[1].selectAccount(CONTAS[2]);
      });
      expect(auth.switchAccount).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1", email: "bia@mail.com" } });
    });

    it("token recusado na troca também pede para entrar de novo", async () => {
      const auth = authFalso();
      auth.switchAccount.mockRejectedValueOnce(new DomainError("A sessão dessa conta expirou.", "REAUTH_REQUIRED"));
      const perfil = casos();
      const { result } = await renderHook(() => usePerfilViewModel(perfil, auth));
      await waitFor(() => expect(result.current[0].status).toBe("content"));
      await act(async () => {
        result.current[1].selectAccount(CONTAS[1]);
      });
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1", email: "ana@mail.com" } }),
      );
    });

    it("adicionar outra conta abre a entrada; remover tira da lista", async () => {
      const auth = authFalso();
      auth.listAccounts.mockResolvedValue(CONTAS);
      const perfil = casos();
      const { result } = await renderHook(() => usePerfilViewModel(perfil, auth));
      await waitFor(() => expect(result.current[0].status).toBe("content"));
      await act(async () => {
        result.current[1].addAccount();
      });
      expect(mockPush).toHaveBeenCalledWith({ pathname: "/login", params: { adicionar: "1" } });
      await act(async () => {
        result.current[1].removeAccount(CONTAS[1]);
      });
      expect(auth.removeAccount).toHaveBeenCalledWith("u2");
      await act(async () => {
        result.current[1].removeAccount(CONTAS[0]);
      });
      expect(auth.removeAccount).not.toHaveBeenCalledWith("u1");
    });

    it("sair com outra conta salva passa para ela em vez de ir ao login", async () => {
      const auth = authFalso();
      auth.signOut.mockResolvedValueOnce({ ...SESSAO, user: { ...SESSAO.user, id: "u2" } });
      const perfil = casos();
      const { result } = await renderHook(() => usePerfilViewModel(perfil, auth));
      await waitFor(() => expect(result.current[0].status).toBe("content"));
      await act(async () => {
        result.current[1].logout();
      });
      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
      expect(mockReplace).not.toHaveBeenCalledWith("/login");
    });
  });
});
