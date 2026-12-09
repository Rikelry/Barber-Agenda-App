import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Platform } from "react-native";

import { DomainError } from "@/model/errors";
import { GoogleAuthService } from "@/infra/services/googleAuthService";

const mockConfigure = jest.fn((..._args: unknown[]) => undefined);
const mockHasPlayServices = jest.fn(async (..._args: unknown[]) => undefined);
const mockSignIn = jest.fn(async (..._args: unknown[]): Promise<unknown> => ({ type: "cancelled" }));
const mockSignOut = jest.fn(async (..._args: unknown[]) => undefined);

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: {
    configure: (...args: unknown[]) => mockConfigure(...args),
    hasPlayServices: (...args: unknown[]) => mockHasPlayServices(...args),
    signIn: (...args: unknown[]) => mockSignIn(...args),
    signOut: (...args: unknown[]) => mockSignOut(...args),
  },
  isSuccessResponse: (resposta: { type?: string }) => resposta?.type === "success",
  isErrorWithCode: (erro: unknown) => typeof (erro as { code?: unknown })?.code === "number",
  statusCodes: { SIGN_IN_CANCELLED: 12501, IN_PROGRESS: 12502, PLAY_SERVICES_NOT_AVAILABLE: 12500 },
}));

beforeEach(() => {
  Platform.OS = "ios";
  mockSignIn.mockReset();
  mockHasPlayServices.mockReset();
  mockHasPlayServices.mockResolvedValue(undefined);
  mockSignOut.mockReset();
});

describe("GoogleAuthService", () => {
  it("configura o SDK com os Client IDs vindos das variáveis de ambiente", () => {
    new GoogleAuthService();
    expect(mockConfigure).toHaveBeenCalledTimes(1);
    const [opcoes] = mockConfigure.mock.calls[0] as [{ webClientId?: string; iosClientId?: string }];
    expect(opcoes).toHaveProperty("webClientId", process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);
    expect(opcoes).toHaveProperty("iosClientId", process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  });

  it("devolve o ID token quando o usuário escolhe a conta", async () => {
    mockSignIn.mockResolvedValueOnce({ type: "success", data: { idToken: "id-token" } });
    await expect(new GoogleAuthService().signIn()).resolves.toEqual({ idToken: "id-token" });
  });

  it("trata o cancelamento do seletor de contas", async () => {
    mockSignIn.mockResolvedValueOnce({ type: "cancelled" });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({
      code: "CANCELLED",
      message: "Login com Google cancelado.",
    });
  });

  it("trata a falha de disponibilidade do Google Play Services", async () => {
    mockSignIn.mockRejectedValueOnce({ code: 12500 });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  it("mostra o código do Google nos outros erros (10 = app não registrado no Google Cloud)", async () => {
    mockSignIn.mockRejectedValueOnce({ code: 10 });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({
      code: "SERVER",
      message: "Não foi possível entrar com o Google (código 10). Tente novamente.",
    });
  });

  it("trata um erro inesperado do SDK", async () => {
    mockSignIn.mockRejectedValueOnce(new Error("boom"));
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({ code: "SERVER" });
  });

  it("traduz o cancelamento vindo do SDK (código 12501)", async () => {
    mockSignIn.mockRejectedValueOnce({ code: 12501 });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({
      code: "CANCELLED",
      message: "Login com Google cancelado.",
    });
  });

  it("avisa quando já existe um login com Google em andamento (código 12502)", async () => {
    mockSignIn.mockRejectedValueOnce({ code: 12502 });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "Já existe um login com Google em andamento.",
    });
  });

  it("repassa um DomainError já traduzido sem envolver de novo", async () => {
    const jaTraduzido = new DomainError("Login com Google cancelado.", "CANCELLED");
    mockSignIn.mockRejectedValueOnce(jaTraduzido);
    await expect(new GoogleAuthService().signIn()).rejects.toBe(jaTraduzido);
  });

  it("no Android exige o Google Play Services atualizado antes de entrar", async () => {
    Platform.OS = "android";
    mockSignIn.mockResolvedValueOnce({ type: "success", data: { idToken: "id-android" } });
    await expect(new GoogleAuthService().signIn()).resolves.toEqual({ idToken: "id-android" });
    expect(mockHasPlayServices).toHaveBeenCalledWith({ showPlayServicesUpdateDialog: true });
  });

  it("no Android traduz a falha do Google Play Services", async () => {
    Platform.OS = "android";
    mockHasPlayServices.mockRejectedValueOnce({ code: 12500 });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  it("recusa quando a conta Google não devolve o ID token", async () => {
    mockSignIn.mockResolvedValueOnce({ type: "success", data: {} });
    await expect(new GoogleAuthService().signIn()).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "Não foi possível ler a sua conta Google. Tente novamente.",
    });
  });

  it("encerra a sessão do Google no aparelho", async () => {
    await new GoogleAuthService().signOut();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
