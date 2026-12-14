import { describe, expect, it, jest } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";

import type { Barbershop } from "@/model/entities/barbershop";
import { DomainError, ValidationError } from "@/model/errors";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import { mensagemSancao, useSancaoViewModel } from "@/viewmodel/useSancaoViewModel";

import { agir } from "../helpers/authFalso";

const BARBEARIA: Barbershop = {
  id: "b1",
  name: "Barbearia X",
  address: "Rua A",
  phone: "86999990000",
  avatarUrl: null,
  moderationStatus: "aprovada",
};

const casosFalsos = (): jest.Mocked<IModerationUseCases> => ({
  canModerate: jest.fn(() => true),
  listPending: jest.fn(async () => []),
  approve: jest.fn(async () => undefined),
  reject: jest.fn(async () => undefined),
  listReports: jest.fn(async () => []),
  dismissReport: jest.fn(async () => undefined),
  listSanctioned: jest.fn(async () => []),
  availableSanctions: jest.fn(() => ["aviso", "bloqueio", "banimento"]),
  applySanction: jest.fn(async () => ({ ...BARBEARIA, moderationStatus: "banida" })),
});

describe("useSancaoViewModel", () => {
  it("open monta as opções, escolhe a primeira ação e limpa os campos", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));

    await agir(() => result.current[1].selectGuideline("outro"));
    await agir(() => result.current[1].setMessage("texto antigo"));
    await agir(() => result.current[1].open(BARBEARIA));

    expect(result.current[0].target).toEqual({ id: "b1", name: "Barbearia X" });
    expect(result.current[0].options.map((o) => o.value)).toEqual(["aviso", "bloqueio", "banimento"]);
    expect(result.current[0].action).toBe("aviso");
    expect(result.current[0].guideline).toBeNull();
    expect(result.current[0].message).toBe("");
    expect(result.current[0].guidelineError).toBeNull();
    expect(result.current[0].messageError).toBeNull();
  });

  it("sem sanções disponíveis a ação fica nula", async () => {
    const casos = casosFalsos();
    casos.availableSanctions.mockReturnValueOnce([]);
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));

    await agir(() => result.current[1].open(BARBEARIA));
    expect(result.current[0].options).toEqual([]);
    expect(result.current[0].action).toBeNull();
  });

  it("escolher ação/diretriz e digitar a mensagem atualizam e limpam os erros", async () => {
    const casos = casosFalsos();
    casos.applySanction.mockRejectedValueOnce(
      new ValidationError({ guideline: "Escolha a diretriz.", message: "Escreva a mensagem." }),
    );
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));

    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].guidelineError).toBe("Escolha a diretriz."));
    expect(result.current[0].messageError).toBe("Escreva a mensagem.");

    await agir(() => result.current[1].selectAction("banimento"));
    expect(result.current[0].action).toBe("banimento");
    expect(result.current[0].guidelineError).toBeNull();
    expect(result.current[0].messageError).toBeNull();

    casos.applySanction.mockRejectedValueOnce(new ValidationError({ guideline: "g", message: "m" }));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].guidelineError).toBe("g"));

    await agir(() => result.current[1].selectGuideline("fraude"));
    expect(result.current[0].guideline).toBe("fraude");
    expect(result.current[0].guidelineError).toBeNull();

    await agir(() => result.current[1].setMessage("Relato"));
    expect(result.current[0].message).toBe("Relato");
    expect(result.current[0].messageError).toBeNull();
  });

  it("dismiss fecha quando não está enviando e é ignorado durante o envio", async () => {
    const casos = casosFalsos();
    let resolver: (b: Barbershop) => void = () => undefined;
    casos.applySanction.mockImplementationOnce(
      () =>
        new Promise<Barbershop>((resolve) => {
          resolver = resolve;
        }),
    );
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));

    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].confirm());
    expect(result.current[0].sending).toBe(true);

    await agir(() => result.current[1].dismiss());
    expect(result.current[0].target).not.toBeNull();

    await agir(() => resolver(BARBEARIA));
    await waitFor(() => expect(result.current[0].target).toBeNull());

    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].dismiss());
    expect(result.current[0].target).toBeNull();
  });

  it("confirm sem alvo ou sem ação não faz nada", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));

    await agir(() => result.current[1].confirm());
    expect(casos.applySanction).not.toHaveBeenCalled();

    casos.availableSanctions.mockReturnValueOnce([]);
    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].confirm());
    expect(casos.applySanction).not.toHaveBeenCalled();
  });

  it("confirm aplica a sanção e avisa o sucesso", async () => {
    const casos = casosFalsos();
    const atualizada: Barbershop = { ...BARBEARIA, moderationStatus: "banida" };
    casos.applySanction.mockResolvedValueOnce(atualizada);
    const onApplied = jest.fn();
    const { result } = await renderHook(() => useSancaoViewModel(casos, onApplied));

    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].selectAction("banimento"));
    await agir(() => result.current[1].selectGuideline("discurso_odio"));
    await agir(() => result.current[1].setMessage("Nome racista"));
    await agir(() => result.current[1].confirm());

    await waitFor(() => expect(result.current[0].target).toBeNull());
    expect(casos.applySanction).toHaveBeenCalledWith("b1", "banimento", "discurso_odio", "Nome racista");
    expect(onApplied).toHaveBeenCalledWith(atualizada, "banimento", "Barbearia X");
  });

  it("confirm: ValidationError por campo, DomainError e erro comum viram mensagem", async () => {
    const casos = casosFalsos();
    const onApplied = jest.fn();
    const { result } = await renderHook(() => useSancaoViewModel(casos, onApplied));

    casos.applySanction.mockRejectedValueOnce(
      new ValidationError({ guideline: "Escolha a diretriz.", message: "Escreva a mensagem." }),
    );
    await agir(() => result.current[1].open(BARBEARIA));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].guidelineError).toBe("Escolha a diretriz."));
    expect(result.current[0].messageError).toBe("Escreva a mensagem.");

    casos.applySanction.mockRejectedValueOnce(new DomainError("Não autorizado.", "UNAUTHORIZED"));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].messageError).toBe("Não autorizado."));

    casos.applySanction.mockRejectedValueOnce(new Error("boom"));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].messageError).toBe("Erro inesperado. Tente de novo."));
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("confirm: ValidationError sem um dos campos zera o outro erro", async () => {
    const casos = casosFalsos();
    const { result } = await renderHook(() => useSancaoViewModel(casos, jest.fn()));
    await agir(() => result.current[1].open(BARBEARIA));

    casos.applySanction.mockRejectedValueOnce(new ValidationError({ message: "Escreva a mensagem." }));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].messageError).toBe("Escreva a mensagem."));
    expect(result.current[0].guidelineError).toBeNull();

    casos.applySanction.mockRejectedValueOnce(new ValidationError({ guideline: "Escolha a diretriz." }));
    await agir(() => result.current[1].confirm());
    await waitFor(() => expect(result.current[0].guidelineError).toBe("Escolha a diretriz."));
    expect(result.current[0].messageError).toBeNull();
  });
});

describe("mensagemSancao", () => {
  it("monta a mensagem de cada ação", () => {
    expect(mensagemSancao("aviso", "Barber X")).toBe("Aviso enviado ao dono de Barber X.");
    expect(mensagemSancao("bloqueio", "Barber X")).toBe("Barber X foi bloqueada.");
    expect(mensagemSancao("banimento", "Barber X")).toBe("Barber X foi banida.");
    expect(mensagemSancao("reativacao", "Barber X")).toBe("Barber X foi reativada.");
  });
});
