import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import { DomainError, ValidationError } from "@/model/errors";
import { useLoginViewModel } from "@/viewmodel/useLoginViewModel";

import { agir, authFalso } from "../helpers/authFalso";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    dismissTo: (...a: unknown[]) => mockDismissTo(...a),
    back: () => mockBack(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (efeito: () => void) => require("react").useEffect(efeito, [efeito]),
}));
const mockPedirPermissao = jest.fn(async () => true);
const mockLimparLembretes = jest.fn(async () => undefined);
jest.mock("@/di/container", () => ({
  authUseCases: {},
  notificationUseCases: {
    requestPermission: () => mockPedirPermissao(),
    syncAppointmentReminders: async () => undefined,
    clearReminders: () => mockLimparLembretes(),
  },
}));

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockParams = {};
});

describe("useLoginViewModel", () => {
  it("chegando pela sessão expirada, avisa que precisa entrar de novo", async () => {
    mockParams = { sessao: "expirada" };
    const { result } = await renderHook(() => useLoginViewModel(authFalso()));
    expect(result.current[0].errorMessage).toBe("Sua sessão expirou. Entre de novo.");
  });

  it("mostra erro por campo e erro de credenciais; ao entrar vai para a Home", async () => {
    const auth = authFalso();
    auth.login
      .mockRejectedValueOnce(new ValidationError({ email: "Informe um e-mail válido." }))
      .mockRejectedValueOnce(new DomainError("E-mail ou senha inválidos.", "UNAUTHORIZED"));
    const { result } = await renderHook(() => useLoginViewModel(auth));

    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].fieldErrors.email).toBe("Informe um e-mail válido."));
    await agir(() => result.current[1].setField("email", "l@mail.com"));
    expect(result.current[0].fieldErrors.email).toBeUndefined();

    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("E-mail ou senha inválidos."));

    await agir(() => result.current[1].submit());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(auth.login).toHaveBeenLastCalledWith({ email: "l@mail.com", password: "" });
  });

  it("links levam para recuperar senha e criar conta", async () => {    const { result } = await renderHook(() => useLoginViewModel(authFalso()));
    await agir(() => result.current[1].goRecoverPassword());
    await agir(() => result.current[1].goRegister());
    expect(mockPush.mock.calls).toEqual([["/recuperar-senha"], ["/cadastro"]]);
  });

  it("entrar com Google mostra o erro e, ao dar certo, vai para a Home", async () => {
    const auth = authFalso();
    auth.loginWithGoogle.mockRejectedValueOnce(new DomainError("Login com Google cancelado.", "CANCELLED"));
    const { result } = await renderHook(() => useLoginViewModel(auth));

    await agir(() => result.current[1].loginWithGoogle());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Login com Google cancelado."));

    await agir(() => result.current[1].loginWithGoogle());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(auth.loginWithGoogle).toHaveBeenCalledTimes(2);
  });

  it("primeiro login com Google (conta sem telefone) abre o completar cadastro", async () => {
    const auth = authFalso();
    auth.needsProfileCompletion.mockReturnValue(true);
    const { result } = await renderHook(() => useLoginViewModel(auth));
    await agir(() => result.current[1].loginWithGoogle());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/completar-cadastro"));
  });

  it("o sheet começa recolhido, expande, abre o e-mail, volta limpando os erros e recolhe", async () => {
    const auth = authFalso();
    auth.login.mockRejectedValueOnce(new ValidationError({ email: "Informe um e-mail válido." }));
    const { result } = await renderHook(() => useLoginViewModel(auth));
    expect(result.current[0].mode).toBe("recolhido");
    await agir(() => result.current[1].expand());
    expect(result.current[0].mode).toBe("inicio");
    await agir(() => result.current[1].openEmail());
    expect(result.current[0].mode).toBe("email");
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(Object.keys(result.current[0].fieldErrors).length).toBeGreaterThan(0));
    await agir(() => result.current[1].back());
    expect(result.current[0].mode).toBe("inicio");
    expect(result.current[0].fieldErrors).toEqual({});
    await agir(() => result.current[1].collapse());
    expect(result.current[0].mode).toBe("recolhido");
  });

  it("ao abrir a tela de entrada pede a permissão de notificação", async () => {
    mockPedirPermissao.mockClear();
    await renderHook(() => useLoginViewModel(authFalso()));
    expect(mockPedirPermissao).toHaveBeenCalledTimes(1);
  });

  it("adicionando outra conta: e-mail preenchido, entra e volta ao Início; cancelar volta sem trocar", async () => {
    mockParams = { adicionar: "1", email: "ana@mail.com" };
    const auth = authFalso();
    const { result } = await renderHook(() => useLoginViewModel(auth));
    expect(result.current[0].adding).toBe(true);
    expect(result.current[0].mode).toBe("email");
    expect(result.current[0].form.email).toBe("ana@mail.com");
    // Adicionando, o sheet não recolhe: sair é pelo Fechar.
    await agir(() => result.current[1].collapse());
    expect(result.current[0].mode).toBe("email");

    await agir(() => result.current[1].setField("password", "12345678"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith("/"));
    expect(mockLimparLembretes).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();

    await agir(() => result.current[1].cancelAdd());
    expect(mockBack).toHaveBeenCalled();
  });
});
