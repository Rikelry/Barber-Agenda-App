import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";

import type { IAuthUseCases } from "@/usecase/iAuthUseCases";
import type { INotificationUseCases } from "@/usecase/iNotificationUseCases";
import { useSessaoViewModel } from "@/viewmodel/useSessaoViewModel";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) } }));
jest.mock("@/di/container", () => ({
  authUseCases: { onSessionExpired: () => () => undefined },
  notificationUseCases: { clearReminders: async () => undefined },
}));

describe("useSessaoViewModel", () => {
  it("sem argumentos usa os casos do container (branch padrão)", async () => {
    const { result } = await renderHook(() => useSessaoViewModel());
    expect(result.current[0].expired).toBe(false);
  });

  it("sessão expirada: apaga os lembretes e volta para o login com o aviso", async () => {
    let avisar: () => void = () => undefined;
    const parar = jest.fn();
    const auth = {
      onSessionExpired: jest.fn((ouvinte: () => void) => {
        avisar = ouvinte;
        return parar;
      }),
    } as unknown as IAuthUseCases;
    const notificacoes = { clearReminders: jest.fn(async () => undefined) } as unknown as INotificationUseCases;

    const { result, unmount } = await renderHook(() => useSessaoViewModel(auth, notificacoes));
    expect(result.current[0].expired).toBe(false);

    await act(async () => {
      avisar();
    });
    expect(result.current[0].expired).toBe(true);
    expect(notificacoes.clearReminders).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({ pathname: "/login", params: { sessao: "expirada" } });

    await act(async () => {
      await unmount();
    });
    expect(parar).toHaveBeenCalled();
  });
});
