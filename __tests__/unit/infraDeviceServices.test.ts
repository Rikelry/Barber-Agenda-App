import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Linking, Platform } from "react-native";

import { DomainError } from "@/model/errors";
import type { IApiService, LocalFile } from "@/model/services/iApiService";
import { ExpoImagePickerService } from "@/infra/services/expoImagePickerService";
import { ExpoLocalNotificationService } from "@/infra/services/expoLocalNotificationService";
import { HttpImageStorageService } from "@/infra/services/httpImageStorageService";
import { LinkingMapsService } from "@/infra/services/linkingMapsService";

// --- Mocks de módulos nativos -------------------------------------------------------------

const mockSetChannel = jest.fn<(...args: unknown[]) => Promise<void>>();
const mockGetPermissions = jest.fn<() => Promise<{ granted: boolean; canAskAgain: boolean }>>();
const mockRequestPermissions = jest.fn<() => Promise<{ granted: boolean }>>();
const mockGetAllScheduled = jest.fn<() => Promise<{ identifier: string }[]>>();
const mockSchedule = jest.fn<(...args: unknown[]) => Promise<void>>();
const mockCancelScheduled = jest.fn<(...args: unknown[]) => Promise<void>>();

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: (...args: unknown[]) => mockSetChannel(...(args as [])),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: () => mockRequestPermissions(),
  getAllScheduledNotificationsAsync: () => mockGetAllScheduled(),
  scheduleNotificationAsync: (...args: unknown[]) => mockSchedule(...(args as [])),
  cancelScheduledNotificationAsync: (...args: unknown[]) => mockCancelScheduled(...(args as [])),
  SchedulableTriggerInputTypes: { DATE: "date" },
  AndroidImportance: { HIGH: 4 },
}));

const mockRequestMediaLibrary = jest.fn<() => Promise<{ granted: boolean }>>();
const mockLaunchImageLibrary = jest.fn<() => Promise<unknown>>();

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: () => mockRequestMediaLibrary(),
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchImageLibrary(...(args as [])),
}));

const mockResize = jest.fn();
const mockRenderAsync = jest.fn<() => Promise<{ saveAsync: (o: unknown) => Promise<{ uri: string }> }>>();
const mockManipulate = jest.fn(() => ({ resize: mockResize, renderAsync: mockRenderAsync }));

jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: (...args: unknown[]) => mockManipulate(...(args as [])) },
  SaveFormat: { JPEG: "jpeg" },
}));

const arquivo: LocalFile = { uri: "file:///foto.jpg", name: "foto.jpg", mimeType: "image/jpeg" };

// --- LinkingMapsService --------------------------------------------------------------------

describe("LinkingMapsService", () => {
  const openURL = jest.spyOn(Linking, "openURL");

  beforeEach(() => {
    openURL.mockReset();
    Platform.OS = "ios";
  });

  it("abre o app de mapas do aparelho com o endereço codificado", async () => {
    openURL.mockResolvedValueOnce();

    await new LinkingMapsService().openAddress("Rua A, 10");

    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith(`maps:0,0?q=${encodeURIComponent("Rua A, 10")}`);
  });

  it("cai para o Google Maps no navegador quando não há app de mapas", async () => {
    openURL.mockRejectedValueOnce(new Error("sem app")).mockResolvedValueOnce();

    await new LinkingMapsService().openAddress("Rua B, 20");

    expect(openURL).toHaveBeenCalledTimes(2);
    expect(openURL).toHaveBeenLastCalledWith(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Rua B, 20")}`,
    );
  });

  it("usa o Google Maps direto quando a plataforma não tem esquema nativo", async () => {
    // select() fixa 'ios'; sem a chave da plataforma o serviço usa o endereço web.
    const select = jest.spyOn(Platform, "select").mockReturnValueOnce(undefined);
    openURL.mockResolvedValueOnce();

    await new LinkingMapsService().openAddress("Rua C, 30");

    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL.mock.calls[0]?.[0]).toContain("https://www.google.com/maps/search");
    select.mockRestore();
  });
});

// --- HttpImageStorageService ---------------------------------------------------------------

describe("HttpImageStorageService", () => {
  const criarApi = (upload: jest.Mock) => ({ upload } as unknown as IApiService);

  it("devolve a URL quando o servidor aceita o envio", async () => {
    const upload = jest.fn(async (..._args: unknown[]) => ({ url: "https://cdn/img.png" }));

    await expect(
      new HttpImageStorageService(criarApi(upload)).upload(arquivo, "portfolio", "u-1"),
    ).resolves.toBe("https://cdn/img.png");

    const [caminho, , campos] = upload.mock.calls[0] as [string, unknown, Record<string, string>];
    expect(caminho).toBe("/storage/upload");
    expect(campos).toEqual({ folder: "portfolio", id: "u-1" });
  });

  it("não envia o id quando o dono não é informado", async () => {
    const upload = jest.fn(async (..._args: unknown[]) => ({ url: "https://cdn/img.png" }));

    await new HttpImageStorageService(criarApi(upload)).upload(arquivo, "users");

    const [, , campos] = upload.mock.calls[0] as [string, unknown, Record<string, string>];
    expect(campos).toEqual({ folder: "users" });
  });

  it("falha com INVALID_DATA quando o servidor não devolve URL", async () => {
    const upload = jest.fn(async (..._args: unknown[]) => ({ url: 123 }));

    await expect(
      new HttpImageStorageService(criarApi(upload)).upload(arquivo, "services"),
    ).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  it("falha com INVALID_DATA quando o servidor não devolve nada", async () => {
    const upload = jest.fn(async (..._args: unknown[]) => undefined);

    await expect(
      new HttpImageStorageService(criarApi(upload)).upload(arquivo, "services"),
    ).rejects.toBeInstanceOf(DomainError);
  });
});

// --- ExpoImagePickerService ----------------------------------------------------------------

describe("ExpoImagePickerService", () => {
  beforeEach(() => {
    mockRequestMediaLibrary.mockReset();
    mockLaunchImageLibrary.mockReset();
    mockManipulate.mockClear();
    mockResize.mockClear();
    mockRenderAsync.mockReset();
    mockRenderAsync.mockResolvedValue({ saveAsync: async () => ({ uri: "file:///reduzida.jpg" }) });
  });

  it("devolve null quando a permissão da galeria é negada", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: false });

    await expect(new ExpoImagePickerService().pickImage()).resolves.toBeNull();
    expect(mockLaunchImageLibrary).not.toHaveBeenCalled();
  });

  it("devolve null quando a pessoa cancela a escolha", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: true });
    mockLaunchImageLibrary.mockResolvedValueOnce({ canceled: true, assets: [] });

    await expect(new ExpoImagePickerService().pickImage()).resolves.toBeNull();
  });

  it("devolve null quando não vem nenhuma foto", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: true });
    mockLaunchImageLibrary.mockResolvedValueOnce({ canceled: false, assets: [] });

    await expect(new ExpoImagePickerService().pickImage()).resolves.toBeNull();
  });

  it("reduz a foto horizontal para o lado maior de 1600", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: true });
    mockLaunchImageLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "file:///grande.jpg", width: 3000, height: 2000 }],
    });

    await expect(new ExpoImagePickerService().pickImage()).resolves.toEqual({
      uri: "file:///reduzida.jpg",
      mimeType: "image/jpeg",
      name: "foto.jpg",
    });
    expect(mockResize).toHaveBeenCalledWith({ width: 1600, height: null });
  });

  it("reduz a foto vertical pelo lado maior", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: true });
    mockLaunchImageLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "file:///alta.jpg", width: 1000, height: 2400 }],
    });

    await new ExpoImagePickerService().pickImage();

    expect(mockResize).toHaveBeenCalledWith({ width: null, height: 1600 });
  });

  it("não redimensiona fotos que já são pequenas", async () => {
    mockRequestMediaLibrary.mockResolvedValueOnce({ granted: true });
    mockLaunchImageLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "file:///pequena.jpg", width: 800, height: 600 }],
    });

    await new ExpoImagePickerService().pickImage();

    expect(mockResize).not.toHaveBeenCalled();
  });
});

// --- ExpoLocalNotificationService ----------------------------------------------------------

describe("ExpoLocalNotificationService", () => {
  beforeEach(() => {
    Platform.OS = "ios";
    mockSetChannel.mockReset();
    mockGetPermissions.mockReset();
    mockRequestPermissions.mockReset();
    mockGetAllScheduled.mockReset();
    mockSchedule.mockReset();
    mockCancelScheduled.mockReset();
  });

  it("devolve true quando a permissão já estava concedida", async () => {
    mockGetPermissions.mockResolvedValueOnce({ granted: true, canAskAgain: true });

    await expect(new ExpoLocalNotificationService().requestPermission()).resolves.toBe(true);
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it("pede a permissão quando ainda pode perguntar", async () => {
    mockGetPermissions.mockResolvedValueOnce({ granted: false, canAskAgain: true });
    mockRequestPermissions.mockResolvedValueOnce({ granted: true });

    await expect(new ExpoLocalNotificationService().requestPermission()).resolves.toBe(true);
  });

  it("devolve false quando o sistema não permite mais perguntar", async () => {
    mockGetPermissions.mockResolvedValueOnce({ granted: false, canAskAgain: false });

    await expect(new ExpoLocalNotificationService().requestPermission()).resolves.toBe(false);
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it("cria o canal no Android antes de pedir a permissão", async () => {
    Platform.OS = "android";
    mockSetChannel.mockResolvedValueOnce(undefined);
    mockGetPermissions.mockResolvedValueOnce({ granted: true, canAskAgain: true });

    await new ExpoLocalNotificationService().requestPermission();

    expect(mockSetChannel).toHaveBeenCalledTimes(1);
    expect(mockSetChannel.mock.calls[0]?.[0]).toBe("lembretes");
  });

  it("lista só os lembretes deste app, sem o prefixo", async () => {
    mockGetAllScheduled.mockResolvedValueOnce([
      { identifier: "lembrete:a" },
      { identifier: "outro-app" },
      { identifier: "lembrete:b" },
    ]);

    await expect(new ExpoLocalNotificationService().listScheduledIds()).resolves.toEqual(["a", "b"]);
  });

  it("agenda o lembrete com o id prefixado e o canal", async () => {
    mockSchedule.mockResolvedValueOnce(undefined);
    const at = new Date("2026-12-09T14:30:00.000Z");

    await new ExpoLocalNotificationService().schedule({ id: "a", title: "Corte", body: "Amanhã", at });

    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const chamada = mockSchedule.mock.calls[0]?.[0] as unknown as {
      identifier: string;
      content: { title: string; body: string };
      trigger: { type: string; date: Date; channelId?: string };
    };
    expect(chamada.identifier).toBe("lembrete:a");
    expect(chamada.content).toEqual({ title: "Corte", body: "Amanhã" });
    expect(chamada.trigger.date).toBe(at);
    expect(chamada.trigger.channelId).toBe("lembretes");
  });

  it("agenda sem canal quando o Android não conseguiu criá-lo", async () => {
    Platform.OS = "android";
    mockSetChannel.mockRejectedValueOnce(new Error("sem canal"));
    mockSchedule.mockResolvedValueOnce(undefined);

    await new ExpoLocalNotificationService().schedule({
      id: "a",
      title: "Corte",
      body: "Amanhã",
      at: new Date("2026-12-09T14:30:00.000Z"),
    });

    const chamada = mockSchedule.mock.calls[0]?.[0] as unknown as { trigger: { channelId?: string } };
    expect(chamada.trigger.channelId).toBeUndefined();
  });

  it("cancela um lembrete pelo id prefixado", async () => {
    mockCancelScheduled.mockResolvedValueOnce(undefined);

    await new ExpoLocalNotificationService().cancel("a");

    expect(mockCancelScheduled).toHaveBeenCalledWith("lembrete:a");
  });

  it("cancela todos os lembretes agendados", async () => {
    mockGetAllScheduled.mockResolvedValueOnce([{ identifier: "lembrete:a" }, { identifier: "lembrete:b" }]);
    mockCancelScheduled.mockResolvedValue(undefined);

    await new ExpoLocalNotificationService().cancelAll();

    expect(mockCancelScheduled).toHaveBeenCalledTimes(2);
  });

  it("na web não usa o módulo nativo: nega permissão, não lista, não agenda nem cancela", async () => {
    Platform.OS = "web";
    const servico = new ExpoLocalNotificationService();

    await expect(servico.requestPermission()).resolves.toBe(false);
    await expect(servico.listScheduledIds()).resolves.toEqual([]);
    await expect(servico.schedule({ id: "a", title: "t", body: "b", at: new Date() })).resolves.toBeUndefined();
    await expect(servico.cancel("a")).resolves.toBeUndefined();

    expect(mockSetChannel).not.toHaveBeenCalled();
    expect(mockGetPermissions).not.toHaveBeenCalled();
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(mockCancelScheduled).not.toHaveBeenCalled();
  });
});
