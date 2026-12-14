// jest.mock de "expo-image": nenhuma imagem real precisa carregar (Thumbnail).
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes.
jest.mock("react-native-safe-area-context", () => {
  const react = require("react");
  const NativeView = require("react-native").View;
  return {
    SafeAreaView: ({ children, ...props }: { children?: unknown }) =>
      react.createElement(NativeView, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// jest.mock da ViewModel da tela: o teste controla o estado e observa as ações.
const mockUseNovaFotoViewModel = jest.fn();
jest.mock("@/viewmodel/useNovaFotoViewModel", () => ({
  useNovaFotoViewModel: () => mockUseNovaFotoViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Service } from "@/model/entities/service";
import NovaFoto from "@/view/portfolio/nova";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type { PortfolioPhotoForm } from "@/usecase/iPortfolioUseCases";
import type { NovaFotoActions, NovaFotoState } from "@/viewmodel/useNovaFotoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const SERVICO: Service = {
  id: "s1",
  barbershopId: "b1",
  name: "Corte",
  description: null,
  durationMinutes: 45,
  price: 40,
  imageUrl: null,
};

const FORM: PortfolioPhotoForm = { caption: "", serviceId: null, featured: true, consent: false };

const criarEstado = (over: Partial<NovaFotoState> = {}): NovaFotoState => ({
  photoUri: null,
  form: FORM,
  services: [SERVICO],
  fieldErrors: {},
  saving: false,
  errorMessage: null,
  ...over,
});

const criarAcoes = (): NovaFotoActions => ({
  pickPhoto: jest.fn(),
  setCaption: jest.fn(),
  toggleService: jest.fn(),
  setFeatured: jest.fn(),
  setConsent: jest.fn(),
  publish: jest.fn(),
  goBack: jest.fn(),
});

describe("NovaFoto", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("escolhe a foto, preenche e publica", async () => {
    const acoes = criarAcoes();
    mockUseNovaFotoViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<NovaFoto />);

    expect(screen.getByRole("header", { name: "Nova foto" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(acoes.goBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Escolher foto na galeria" }));
    expect(acoes.pickPhoto).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText("Legenda"), "Degradê");
    expect(acoes.setCaption).toHaveBeenCalledWith("Degradê");

    await fireEvent.press(screen.getByRole("button", { name: "Corte" }));
    expect(acoes.toggleService).toHaveBeenCalledWith("s1");

    await fireEvent.press(screen.getByRole("switch"));
    expect(acoes.setFeatured).toHaveBeenCalledWith(false);

    await fireEvent.press(screen.getByRole("checkbox", { name: "O cliente da foto autorizou a publicação" }));
    expect(acoes.setConsent).toHaveBeenCalledWith(true);

    await fireEvent.press(screen.getByRole("button", { name: "Publicar no portfólio" }));
    expect(acoes.publish).toHaveBeenCalledTimes(1);
  });

  it("com foto escolhida mostra a troca", async () => {
    const acoes = criarAcoes();
    mockUseNovaFotoViewModel.mockReturnValue([criarEstado({ photoUri: "file://f.png" }), acoes]);

    await comTema(<NovaFoto />);

    expect(screen.getByLabelText("Foto escolhida")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Trocar foto" }));
    expect(acoes.pickPhoto).toHaveBeenCalledTimes(1);
  });

  it("sem serviços não mostra a seção de serviço", async () => {
    mockUseNovaFotoViewModel.mockReturnValue([criarEstado({ services: [] }), criarAcoes()]);

    await comTema(<NovaFoto />);

    expect(screen.queryByText("Serviço")).toBeNull();
  });

  it("enquanto publica mostra Publicando e desabilita", async () => {
    mockUseNovaFotoViewModel.mockReturnValue([criarEstado({ saving: true }), criarAcoes()]);

    await comTema(<NovaFoto />);

    expect(screen.getByRole("button", { name: "Publicando..." })).toBeDisabled();
  });

  it("mostra os erros de campo e o erro geral", async () => {
    mockUseNovaFotoViewModel.mockReturnValue([
      criarEstado({
        fieldErrors: { photo: "Escolha uma foto", caption: "Legenda inválida", consent: "Confirme a autorização" },
        errorMessage: "Não foi possível publicar.",
      }),
      criarAcoes(),
    ]);

    await comTema(<NovaFoto />);

    expect(screen.getByText("Escolha uma foto")).toBeTruthy();
    expect(screen.getByText("Legenda inválida")).toBeTruthy();
    expect(screen.getByText("Confirme a autorização")).toBeTruthy();
    expect(screen.getByText("Não foi possível publicar.")).toBeTruthy();
  });
});
