import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

type RespostaCredencial = { credential?: string };

type ContasGoogle = NonNullable<NonNullable<Window["google"]>["accounts"]>;

// DOM mínimo para exercitar googleAuthService.web.ts no ambiente nativo do jest-expo
// (que não expõe document). Só implementa o que o serviço usa: criar/append elementos,
// atributos, estilo, eventos de clique e busca do botão por 'div[role="button"]'.
type ElementoFalso = {
  tagName: string;
  src: string;
  async: boolean;
  defer: boolean;
  style: Record<string, string>;
  atributos: Record<string, string>;
  filhos: ElementoFalso[];
  listeners: Record<string, Array<() => void>>;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  setAttribute: (nome: string, valor: string) => void;
  appendChild: (filho: ElementoFalso) => ElementoFalso;
  addEventListener: (evento: string, handler: () => void) => void;
  remove: () => void;
  click: () => void;
  querySelector: (seletor: string) => ElementoFalso | null;
};

const acharBotao = (raiz: ElementoFalso): ElementoFalso | null => {
  for (const filho of raiz.filhos) {
    if (filho.tagName === "div" && filho.atributos.role === "button") return filho;
    const neto = acharBotao(filho);
    if (neto) return neto;
  }
  return null;
};

const criarElemento = (tagName: string): ElementoFalso => {
  const elemento: ElementoFalso = {
    tagName,
    src: "",
    async: false,
    defer: false,
    style: {},
    atributos: {},
    filhos: [],
    listeners: {},
    onload: null,
    onerror: null,
    setAttribute(nome, valor) {
      elemento.atributos[nome] = valor;
    },
    appendChild(filho) {
      elemento.filhos.push(filho);
      return filho;
    },
    addEventListener(evento, handler) {
      (elemento.listeners[evento] ??= []).push(handler);
    },
    remove() {
      // O serviço não usa remove(); nada a fazer.
    },
    click() {
      (elemento.listeners.click ?? []).forEach((handler) => handler());
    },
    querySelector() {
      // Único seletor usado pelo serviço: 'div[role="button"]'.
      return acharBotao(elemento);
    },
  };
  return elemento;
};

const GIS_SRC = "https://accounts.google.com/gsi/client";

let head: ElementoFalso;
let body: ElementoFalso;

const instalarDocumento = () => {
  head = criarElemento("head");
  body = criarElemento("body");
  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => criarElemento(tag),
    head,
    body,
  };
};

const scriptDoGis = () => head.filhos.find((filho) => filho.tagName === "script") ?? null;

// require (e não import dinâmico) porque o preset do jest não transforma import() para CJS.
// resetModules garante que o estado do módulo (prontidao/responderCredencial) comece limpo a cada teste.
const carregarModulo = () => {
  jest.resetModules();
  return require("@/infra/services/googleAuthService.web") as typeof import("@/infra/services/googleAuthService.web");
};

// window.google falso que reproduz o contrato do GIS: initialize guarda o callback de
// credencial e renderButton injeta no container um botão (role="button") que, ao ser
// clicado, devolve a credencial configurada.
const montarContas = (opcoes: { credencial?: string | null; comBotao?: boolean } = {}) => {
  const estado = {
    credencial: opcoes.credencial === undefined ? "id-token-web" : opcoes.credencial,
    comBotao: opcoes.comBotao ?? true,
    responder: null as ((resposta: RespostaCredencial) => void) | null,
  };

  const initialize = jest.fn((config: { client_id: string; callback: (resposta: RespostaCredencial) => void }) => {
    estado.responder = config.callback;
  });

  const renderButton = jest.fn((parent: HTMLElement) => {
    if (!estado.comBotao) return;
    const botao = document.createElement("div");
    botao.setAttribute("role", "button");
    botao.addEventListener("click", () => {
      estado.responder?.(estado.credencial === null ? {} : { credential: estado.credencial });
    });
    parent.appendChild(botao);
  });

  const disableAutoSelect = jest.fn(() => undefined);

  const contas: ContasGoogle = { id: { initialize, renderButton, disableAutoSelect } };
  window.google = { accounts: contas };

  return { estado, initialize, renderButton, disableAutoSelect };
};

beforeEach(() => {
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "client-id-web";
  delete window.google;
  instalarDocumento();
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).document;
  delete window.google;
});

describe("GoogleAuthService (web)", () => {
  it("devolve o ID token quando o Google entrega a credencial", async () => {
    montarContas();
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).resolves.toEqual({ idToken: "id-token-web" });
  });

  it("rejeita com INVALID_DATA quando o Google não devolve a credencial", async () => {
    montarContas({ credencial: null });
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "Não foi possível entrar com o Google. Tente novamente.",
    });
  });

  it("falha ao carregar quando o botão do Google não é renderizado", async () => {
    montarContas({ comBotao: false });
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).rejects.toMatchObject({
      code: "SERVER",
      message: "Não foi possível carregar o login do Google. Verifique a conexão e tente novamente.",
    });
  });

  it("avisa quando o Client ID do Google não está configurado", async () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    montarContas();
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).rejects.toMatchObject({
      code: "SERVER",
      message: "Login com Google não está configurado.",
    });
  });

  it("carrega o script do Google e entra depois que ele fica pronto", async () => {
    const mod = carregarModulo();
    const script = scriptDoGis();
    if (!script) throw new Error("O script do GIS não foi injetado.");

    montarContas();
    script.onload?.();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).resolves.toEqual({ idToken: "id-token-web" });
  });

  it("falha ao carregar quando o script do Google dá erro", async () => {
    const mod = carregarModulo();
    const script = scriptDoGis();
    if (!script) throw new Error("O script do GIS não foi injetado.");

    script.onerror?.();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).rejects.toMatchObject({
      code: "SERVER",
      message: "Não foi possível carregar o login do Google. Verifique a conexão e tente novamente.",
    });
  });

  it("falha ao carregar quando o script termina sem expor o Google", async () => {
    const mod = carregarModulo();
    const script = scriptDoGis();
    if (!script) throw new Error("O script do GIS não foi injetado.");

    script.onload?.();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signIn()).rejects.toMatchObject({ code: "SERVER" });
  });

  it("desliga o login automático ao sair", async () => {
    const { disableAutoSelect } = montarContas();
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();
    await servico.signOut();

    expect(disableAutoSelect).toHaveBeenCalledTimes(1);
  });

  it("não quebra ao sair quando o Google não está carregado", async () => {
    const mod = carregarModulo();

    const servico = new mod.GoogleAuthService();

    await expect(servico.signOut()).resolves.toBeUndefined();
  });
});
