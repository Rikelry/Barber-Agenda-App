// jest.mock de "expo-image": a foto das barbearias (Thumbnail) não precisa carregar imagem real.
jest.mock("expo-image", () => ({
  Image: Object.assign(() => null, { prefetch: jest.fn(async () => true) }),
}));

// jest.mock de "expo-symbols": os ícones viram nada; o teste não depende do glifo visual.
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes; devolvemos
// insets fixos e um SafeAreaView simples para a tela montar.
jest.mock("react-native-safe-area-context", () => {
  const react = require("react");
  const NativeView = require("react-native").View;
  return {
    SafeAreaView: ({ children, ...props }: { children?: unknown }) =>
      react.createElement(NativeView, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// jest.mock da ViewModel da tela: o teste controla a aba/estado e observa as ações.
const mockUseModeracaoViewModel = jest.fn();
jest.mock("@/viewmodel/useModeracaoViewModel", () => ({
  useModeracaoViewModel: () => mockUseModeracaoViewModel(),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import type { Barbershop, BarbershopForReview } from "@/model/entities/barbershop";
import type { BarbershopReport, SanctionedBarbershop } from "@/model/entities/moderation";
import Moderacao from "@/view/moderacao";
import { DesignSystemProvider } from "@/view/components/themeProvider";
import type {
  ModeracaoActions,
  ModeracaoState,
} from "@/viewmodel/useModeracaoViewModel";
import type { SancaoActions, SancaoState } from "@/viewmodel/useSancaoViewModel";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

const barbearia: Barbershop = {
  id: "b1",
  name: "Barbearia Nova",
  address: "Rua B, 200",
  phone: "(86) 99999-8888",
  avatarUrl: null,
  moderationStatus: "pendente",
};

const itemAnalise: BarbershopForReview = {
  barbershop: barbearia,
  ownerName: "Lucas Silva",
  ownerEmail: "lucas@exemplo.com",
  submittedAt: new Date(2026, 0, 3),
};

const denuncia: BarbershopReport & { guidelineLabel: string } = {
  id: "d1",
  barbershop: barbearia,
  guideline: "conteudo_improprio",
  description: "Fotos ruins",
  reporterEmail: "cliente@exemplo.com",
  ownerName: "Lucas Silva",
  ownerEmail: "lucas@exemplo.com",
  previousWarnings: 1,
  reportedAt: new Date(2026, 0, 3),
  guidelineLabel: "Fotos ou imagens ilícitas ou impróprias",
};

const sancionada: SanctionedBarbershop = {
  barbershop: {
    ...barbearia,
    id: "b2",
    name: "Barbearia Suspensa",
    moderationStatus: "bloqueada",
    rejectionReason: "Conteúdo impróprio",
  },
  ownerName: "Lucas Silva",
  ownerEmail: "lucas@exemplo.com",
};

const sancao: SancaoState = {
  target: null,
  options: [],
  action: null,
  guidelines: [{ value: "outro", label: "Outro" }],
  guideline: null,
  guidelineError: null,
  message: "",
  messageError: null,
  messageMaxLength: 300,
  sending: false,
};

const criarSancaoAcoes = (): SancaoActions => ({
  open: jest.fn(),
  selectAction: jest.fn(),
  selectGuideline: jest.fn(),
  setMessage: jest.fn(),
  dismiss: jest.fn(),
  confirm: jest.fn(),
});

const criarEstado = (over: Partial<ModeracaoState> = {}): ModeracaoState => ({
  tab: "analise",
  status: "content",
  items: [],
  reports: [],
  sanctioned: [],
  errorMessage: null,
  decidingId: null,
  rejecting: null,
  reason: "",
  reasonError: null,
  reasonMaxLength: 300,
  sanction: sancao,
  message: null,
  ...over,
});

const criarAcoes = (): ModeracaoActions => ({
  setTab: jest.fn(),
  retry: jest.fn(),
  approve: jest.fn(),
  askReject: jest.fn(),
  setReason: jest.fn(),
  dismissReject: jest.fn(),
  confirmReject: jest.fn(),
  discardReport: jest.fn(),
  moderate: jest.fn(),
  openBarbershop: jest.fn(),
  sanction: criarSancaoAcoes(),
  dismissMessage: jest.fn(),
  goBack: jest.fn(),
});

describe("Moderacao", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o carregamento da aba de análise", async () => {
    mockUseModeracaoViewModel.mockReturnValue([criarEstado({ status: "loading" }), criarAcoes()]);

    await comTema(<Moderacao />);

    expect(screen.getByRole("header", { name: "Moderação" })).toBeTruthy();
    expect(screen.getByLabelText("Carregando barbearias em análise")).toBeTruthy();
  });

  it("mostra o erro com a ação de tentar de novo", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ status: "error", errorMessage: "Só administradores analisam barbearias." }),
      acoes,
    ]);

    await comTema(<Moderacao />);

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(acoes.retry).toHaveBeenCalledTimes(1);
  });

  it("na análise vazia mostra o aviso da fila", async () => {
    mockUseModeracaoViewModel.mockReturnValue([criarEstado({ status: "empty" }), criarAcoes()]);

    await comTema(<Moderacao />);

    expect(screen.getByText("Nenhuma barbearia esperando análise")).toBeTruthy();
  });

  it("na análise aprova e pede a recusa da barbearia", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([criarEstado({ items: [itemAnalise] }), acoes]);

    await comTema(<Moderacao />);

    expect(screen.getByRole("header", { name: "Barbearia Nova" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Aprovar Barbearia Nova" }));
    await fireEvent.press(screen.getByRole("button", { name: "Recusar Barbearia Nova" }));

    expect(acoes.approve).toHaveBeenCalledWith(itemAnalise);
    expect(acoes.askReject).toHaveBeenCalledWith(itemAnalise);
  });

  it("no diálogo de recusa preenche o motivo e confirma", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ rejecting: { id: "b1", name: "Barbearia Nova" } }),
      acoes,
    ]);

    await comTema(<Moderacao />);

    expect(screen.getByText("Recusar barbearia?")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Motivo"), "Nome inadequado");
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar recusa" }));

    expect(acoes.setReason).toHaveBeenCalledWith("Nome inadequado");
    expect(acoes.confirmReject).toHaveBeenCalledTimes(1);
  });

  it("na aba de denúncias descarta e modera", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ tab: "denuncias", reports: [denuncia] }),
      acoes,
    ]);

    await comTema(<Moderacao />);

    expect(screen.getByText("Fotos ou imagens ilícitas ou impróprias")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Descartar denúncia contra Barbearia Nova" }));
    await fireEvent.press(screen.getByRole("button", { name: "Moderar Barbearia Nova" }));

    expect(acoes.discardReport).toHaveBeenCalledWith(denuncia);
    expect(acoes.moderate).toHaveBeenCalledWith(barbearia);
  });

  it("na aba de bloqueadas mostra a situação e modera", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ tab: "bloqueadas", sanctioned: [sancionada] }),
      acoes,
    ]);

    await comTema(<Moderacao />);

    expect(screen.getByText("Bloqueada")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Moderar Barbearia Suspensa" }));

    expect(acoes.moderate).toHaveBeenCalledWith(sancionada.barbershop);
  });

  it("troca de aba ao tocar no segmento", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Moderacao />);

    await fireEvent.press(screen.getByRole("radio", { name: "Denúncias" }));

    expect(acoes.setTab).toHaveBeenCalledWith("denuncias");
  });

  it("abre a barbearia pelo nome na denúncia", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ tab: "denuncias", reports: [denuncia] }),
      acoes,
    ]);

    await comTema(<Moderacao />);

    await fireEvent.press(screen.getByRole("link", { name: "Barbearia Nova" }));

    expect(acoes.openBarbershop).toHaveBeenCalledWith("b1");
  });

  it("volta ao tocar em Voltar no cabeçalho", async () => {
    const acoes = criarAcoes();
    mockUseModeracaoViewModel.mockReturnValue([criarEstado(), acoes]);

    await comTema(<Moderacao />);

    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(acoes.goBack).toHaveBeenCalledTimes(1);
  });

  it("mostra o aviso depois de decidir", async () => {
    mockUseModeracaoViewModel.mockReturnValue([
      criarEstado({ message: "Barbearia Nova foi aprovada e já aparece para os clientes." }),
      criarAcoes(),
    ]);

    await comTema(<Moderacao />);

    expect(
      screen.getByText("Barbearia Nova foi aprovada e já aparece para os clientes."),
    ).toBeTruthy();
  });
});
