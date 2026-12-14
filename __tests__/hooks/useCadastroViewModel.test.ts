import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import { DomainError, ValidationError } from "@/model/errors";
import type { IOwnerUseCases } from "@/usecase/iOwnerUseCases";
import { useCadastroViewModel } from "@/viewmodel/useCadastroViewModel";

import { agir, authFalso } from "../helpers/authFalso";

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
jest.mock("expo-router", () => ({
  router: {
    replace: (...a: unknown[]) => mockReplace(...a),
    back: (...a: unknown[]) => mockBack(...a),
    canGoBack: () => mockCanGoBack(),
  },
}));
jest.mock("@/di/container", () => ({ authUseCases: {}, ownerUseCases: {}, imagePicker: {} }));

const dono = (): Parameters<typeof useCadastroViewModel>[1] =>
  ({
    createBarbershop: jest.fn(async () => ({ id: "b1", name: "X", address: "", phone: "", avatarUrl: null })),
  }) as unknown as IOwnerUseCases;

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
  mockCanGoBack.mockReturnValue(true);
});

describe("useCadastroViewModel", () => {
  it("mostra os erros por campo e, com a conta criada, vai para a Home", async () => {
    const auth = authFalso();
    auth.register.mockRejectedValueOnce(new ValidationError({ email: "E-mail já cadastrado." }));
    const { result } = await renderHook(() => useCadastroViewModel(auth));

    await agir(() => result.current[1].setField("email", "l@mail.com"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].fieldErrors.email).toBe("E-mail já cadastrado."));
    expect(mockReplace).not.toHaveBeenCalled();

    await agir(() => result.current[1].submit());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(auth.register).toHaveBeenLastCalledWith(expect.objectContaining({ email: "l@mail.com" }));
  });

  it("dono: cria a conta, segue para a barbearia e, ao cadastrá-la, abre a Gestão", async () => {
    const auth = authFalso();
    const owner = dono();
    const { result } = await renderHook(() => useCadastroViewModel(auth, owner));
    expect(result.current[0].step).toBe("tipo");
    await agir(() => result.current[1].setAccountType("dono"));
    expect(result.current[0].totalSteps).toBe(3);
    await agir(() => result.current[1].next());
    expect(result.current[0].step).toBe("dados");
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].step).toBe("barbearia"));
    expect(mockReplace).not.toHaveBeenCalled();
    await agir(() => result.current[1].setBarbershopField("name", "Barbearia X"));
    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/gestao"));
    expect(auth.refreshSession).toHaveBeenCalled();
  });

  it("register: DomainError mostra a mensagem e um erro comum vira mensagem genérica", async () => {
    const auth = authFalso();
    auth.register.mockRejectedValueOnce(new DomainError("E-mail já cadastrado.", "INVALID_DATA"));
    const { result } = await renderHook(() => useCadastroViewModel(auth));

    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("E-mail já cadastrado."));
    expect(result.current[0].loading).toBe(false);

    auth.register.mockRejectedValueOnce(new Error("boom"));
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));
  });

  it("pickLogo: sucesso guarda a URI; picker que rejeita não muda nada", async () => {
    const auth = authFalso();
    const picker = {
      pickImage: jest.fn(async () => ({ uri: "file://logo.png", name: "logo.png", mimeType: "image/png" })),
    } as unknown as Parameters<typeof useCadastroViewModel>[2];
    const { result } = await renderHook(() => useCadastroViewModel(auth, undefined, picker));

    await agir(() => result.current[1].pickLogo());
    await waitFor(() => expect(result.current[0].logoUri).toBe("file://logo.png"));

    picker.pickImage.mockRejectedValueOnce(new Error("sem permissão"));
    await agir(() => result.current[1].pickLogo());
    expect(result.current[0].logoUri).toBe("file://logo.png");
  });

  it("goBack: do passo dados volta para tipo; do passo tipo usa o histórico ou vai ao login", async () => {
    const auth = authFalso();
    const { result } = await renderHook(() => useCadastroViewModel(auth));

    await agir(() => result.current[1].next());
    expect(result.current[0].step).toBe("dados");
    await agir(() => result.current[1].goBack());
    expect(result.current[0].step).toBe("tipo");

    mockCanGoBack.mockReturnValue(true);
    await agir(() => result.current[1].goBack());
    expect(mockBack).toHaveBeenCalled();

    mockCanGoBack.mockReturnValue(false);
    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("goBack no passo barbearia leva para a Home (a conta já existe)", async () => {
    const auth = authFalso();
    const { result } = await renderHook(() => useCadastroViewModel(auth, dono()));
    await agir(() => result.current[1].setAccountType("dono"));
    await agir(() => result.current[1].next());
    await agir(() => result.current[1].submit());
    await waitFor(() => expect(result.current[0].step).toBe("barbearia"));

    await agir(() => result.current[1].goBack());
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("submitBarbershop: ValidationError vai para os campos por campo", async () => {
    const auth = authFalso();
    const owner = dono();
    (owner.createBarbershop as jest.Mock).mockRejectedValueOnce(new ValidationError({ name: "Informe o nome." }));
    const { result } = await renderHook(() => useCadastroViewModel(auth, owner));

    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(result.current[0].barbershopErrors.name).toBe("Informe o nome."));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("submitBarbershop: DomainError e erro comum viram mensagem", async () => {
    const auth = authFalso();
    const owner = dono();
    const { result } = await renderHook(() => useCadastroViewModel(auth, owner));

    (owner.createBarbershop as jest.Mock).mockRejectedValueOnce(new DomainError("Já existe uma barbearia.", "INVALID_DATA"));
    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Já existe uma barbearia."));

    (owner.createBarbershop as jest.Mock).mockRejectedValueOnce(new Error("boom"));
    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(result.current[0].errorMessage).toBe("Erro inesperado. Tente de novo."));
  });

  it("submitBarbershop: mesmo se refreshSession falhar, abre a Gestão", async () => {
    const auth = authFalso();
    auth.refreshSession.mockRejectedValueOnce(new Error("sem conexão"));
    const owner = dono();
    const { result } = await renderHook(() => useCadastroViewModel(auth, owner));

    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/gestao"));
    expect(auth.refreshSession).toHaveBeenCalled();
  });

  it("skipBarbershop deixa a barbearia para depois e vai para a Home", async () => {
    const { result } = await renderHook(() => useCadastroViewModel(authFalso()));
    await agir(() => result.current[1].skipBarbershop());
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("setBarbershopField limpa o erro daquele campo", async () => {
    const auth = authFalso();
    const owner = dono();
    (owner.createBarbershop as jest.Mock).mockRejectedValueOnce(new ValidationError({ name: "Informe o nome." }));
    const { result } = await renderHook(() => useCadastroViewModel(auth, owner));

    await agir(() => result.current[1].submitBarbershop());
    await waitFor(() => expect(result.current[0].barbershopErrors.name).toBe("Informe o nome."));

    await agir(() => result.current[1].setBarbershopField("name", "Barbearia X"));
    expect(result.current[0].barbershopErrors.name).toBeUndefined();
  });
});
