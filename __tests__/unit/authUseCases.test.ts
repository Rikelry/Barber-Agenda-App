import { describe, expect, it, jest } from "@jest/globals";

import { MemoryAuthSessionService } from "@/infra/services/memoryAuthSessionService";
import type { IAuthDataSource } from "@/model/datasources/iAuthDataSource";
import type { SavedAccount, Session } from "@/model/entities/session";
import { DomainError, ValidationError } from "@/model/errors";
import type { IGoogleAuthService } from "@/model/services/iGoogleAuthService";
import { AuthUseCases, tokenExpirado } from "@/usecase/authUseCases";

const SESSAO: Session = {
  token: "jwt",
  user: { id: "u1", name: "Lucas", email: "lucas@mail.com", phone: "11999999999", avatarUrl: null, memberSince: new Date() },
  roles: ["cliente"],
};

const montar = () => {
  const fonte: jest.Mocked<IAuthDataSource> = {
    login: jest.fn(async () => SESSAO),
    loginWithGoogle: jest.fn(async () => SESSAO),
    register: jest.fn(async () => undefined),
    requestPasswordReset: jest.fn(async () => undefined),
    resetPassword: jest.fn(async () => undefined),
    refreshToken: jest.fn(async () => ({ ...SESSAO, token: "jwt-novo", roles: ["cliente", "owner"] as Session["roles"] })),
  };
  const google: jest.Mocked<IGoogleAuthService> = {
    signIn: jest.fn(async () => ({ idToken: "id-token" })),
    signOut: jest.fn(async () => undefined),
  };
  const sessao = new MemoryAuthSessionService();
  let guardada: Session | null = null;
  // Contas salvas em memória: índice (mais recente primeiro) e o token de cada uma.
  let contas: SavedAccount[] = [];
  const tokens = new Map<string, Session>();
  const armazenamento = {
    load: jest.fn(async () => guardada),
    save: jest.fn(async (s: Session | null) => {
      guardada = s;
    }),
    listAccounts: jest.fn(async () => [...contas]),
    loadAccount: jest.fn(async (id: string) => tokens.get(id) ?? null),
    saveAccount: jest.fn(async (s: Session) => {
      tokens.set(s.user.id, s);
      const { id, name, email, avatarUrl } = s.user;
      contas = [{ userId: id, name, email, avatarUrl }, ...contas.filter((c) => c.userId !== id)];
    }),
    forgetAccountToken: jest.fn(async (id: string) => {
      tokens.delete(id);
    }),
    removeAccount: jest.fn(async (id: string) => {
      tokens.delete(id);
      contas = contas.filter((c) => c.userId !== id);
    }),
  };
  return { fonte, google, sessao, armazenamento, casos: new AuthUseCases(fonte, sessao, armazenamento, google) };
};

const campos = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as ValidationError).fields;

describe("AuthUseCases", () => {
  it("login valida, normaliza o e-mail e guarda a sessão", async () => {
    const { fonte, sessao, casos } = montar();
    expect(await campos(casos.login({ email: "x", password: "" }))).toEqual({
      email: "Informe um e-mail válido.",
      password: "Digite a sua senha.",
    });
    await casos.login({ email: " Lucas@Mail.com ", password: "12345678" });
    expect(fonte.login).toHaveBeenCalledWith("lucas@mail.com", "12345678");
    expect(sessao.getToken()).toBe("jwt");
    expect(casos.getSession()?.user.name).toBe("Lucas");
    casos.logout();
    expect(sessao.getToken()).toBeNull();
  });

  it("guarda a sessão ao entrar e a recupera ao abrir o app; sair apaga", async () => {
    const { google, armazenamento, casos } = montar();
    expect(await casos.restoreSession()).toBeNull();
    await casos.login({ email: "lucas@mail.com", password: "12345678" });
    expect(armazenamento.save).toHaveBeenLastCalledWith(SESSAO);

    const reaberto = new AuthUseCases(montar().fonte, new MemoryAuthSessionService(), armazenamento, google);
    expect((await reaberto.restoreSession())?.token).toBe("jwt");
    expect(reaberto.getSession()?.user.name).toBe("Lucas");

    expect((await reaberto.refreshSession())?.roles).toEqual(["cliente", "owner"]);
    expect(armazenamento.save).toHaveBeenLastCalledWith(expect.objectContaining({ token: "jwt-novo" }));
    reaberto.logout();
    expect(armazenamento.save).toHaveBeenLastCalledWith(null);
  });

  it("ao abrir o app, sessão guardada com token vencido é apagada e a pessoa entra de novo", async () => {
    const { armazenamento, sessao, google } = montar();
    const jwt = (exp: number) => `h.${btoa(JSON.stringify({ sub: "u1", exp }))}.s`;
    const vencido = { ...SESSAO, token: jwt(Math.floor(Date.now() / 1000) - 60) };
    await armazenamento.save(vencido);
    const casos = new AuthUseCases(montar().fonte, sessao, armazenamento, google);
    expect(await casos.restoreSession()).toBeNull();
    expect(armazenamento.save).toHaveBeenLastCalledWith(null);
    expect(tokenExpirado(jwt(Math.floor(Date.now() / 1000) + 3600))).toBe(false);
    expect(tokenExpirado("nao-e-jwt")).toBe(false);
  });

  it("quando a API recusa o token, apaga a sessão guardada e avisa quem ouve", async () => {
    const { sessao, armazenamento, casos } = montar();
    const ouvinte = jest.fn();
    casos.onSessionExpired(ouvinte);
    await casos.login({ email: "lucas@mail.com", password: "12345678" });
    sessao.expire();
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(armazenamento.save).toHaveBeenLastCalledWith(null);
    expect(casos.getSession()).toBeNull();
  });

  it("conta do Google sem telefone precisa completar o cadastro; com telefone, não", async () => {
    const { fonte, casos } = montar();
    expect(casos.needsProfileCompletion()).toBe(false);
    fonte.loginWithGoogle.mockResolvedValueOnce({ ...SESSAO, user: { ...SESSAO.user, phone: "" } });
    await casos.loginWithGoogle();
    expect(casos.needsProfileCompletion()).toBe(true);
    await casos.loginWithGoogle();
    expect(casos.needsProfileCompletion()).toBe(false);
  });

  it("sair também sai da conta Google, para o próximo login abrir o seletor de contas", async () => {
    const { google, casos } = montar();
    await casos.loginWithGoogle();
    casos.logout();
    expect(google.signOut).toHaveBeenCalledTimes(1);
  });

  it("se sair do Google falhar, o logout continua", async () => {
    const { google, casos } = montar();
    google.signOut.mockRejectedValueOnce(new Error("sem Play Services"));
    await casos.loginWithGoogle();
    expect(() => casos.logout()).not.toThrow();
    expect(casos.getSession()).toBeNull();
  });

  it("cadastro valida os campos, envia o telefone só com dígitos e entra na conta", async () => {
    const { fonte, casos } = montar();
    expect(
      await campos(casos.register({ name: "Lu", email: "a", phone: "999", password: "123", confirmPassword: "1234" })),
    ).toEqual({
      name: "Informe o nome completo.",
      email: "Informe um e-mail válido.",
      phone: "Informe o telefone com DDD.",
      password: "A senha precisa de pelo menos 8 caracteres.",
      confirmPassword: "As senhas não coincidem.",
    });
    const sessao = await casos.register({
      name: "Lucas Silva",
      email: "lucas@mail.com",
      phone: "(11) 99999-9999",
      password: "senhaForte1",
      confirmPassword: "senhaForte1",
    });
    expect(fonte.register).toHaveBeenCalledWith({
      name: "Lucas Silva",
      email: "lucas@mail.com",
      phone: "11999999999",
      password: "senhaForte1",
    });
    expect(fonte.login).toHaveBeenCalledWith("lucas@mail.com", "senhaForte1");
    expect(sessao.token).toBe("jwt");
  });

  it("recuperação e redefinição de senha validam antes de chamar a API", async () => {    const { fonte, casos } = montar();
    expect(await campos(casos.requestPasswordReset("errado"))).toEqual({ email: "Informe um e-mail válido." });
    await casos.requestPasswordReset("lucas@mail.com");
    expect(fonte.requestPasswordReset).toHaveBeenCalledWith("lucas@mail.com");

    await expect(casos.resetPassword("", { newPassword: "senhaForte1", confirmPassword: "senhaForte1" })).rejects.toBeInstanceOf(
      DomainError,
    );
    expect(await campos(casos.resetPassword("tk", { newPassword: "senhaForte1", confirmPassword: "outra" }))).toEqual({
      confirmPassword: "As senhas não coincidem.",
    });
    await casos.resetPassword("tk", { newPassword: "senhaForte1", confirmPassword: "senhaForte1" });
    expect(fonte.resetPassword).toHaveBeenCalledWith("tk", "senhaForte1");
  });

  it("login com Google usa o ID token do aparelho e guarda a sessão", async () => {
    const { fonte, google, casos } = montar();
    await casos.loginWithGoogle();
    expect(google.signIn).toHaveBeenCalledTimes(1);
    expect(fonte.loginWithGoogle).toHaveBeenCalledWith("id-token");
    expect(casos.getSession()?.token).toBe("jwt");
  });

  it("login com Google propaga o cancelamento sem chamar a API", async () => {
    const { fonte, google, casos } = montar();
    google.signIn.mockRejectedValueOnce(new DomainError("Login com Google cancelado.", "CANCELLED"));
    await expect(casos.loginWithGoogle()).rejects.toMatchObject({ code: "CANCELLED" });
    expect(fonte.loginWithGoogle).not.toHaveBeenCalled();
  });

  describe("várias contas no aparelho (issue #33)", () => {
    const jwt = (exp: number) => `h.${btoa(JSON.stringify({ sub: "x", exp }))}.s`;
    const valido = jwt(Math.floor(Date.now() / 1000) + 3600);
    const ANA: Session = {
      token: valido,
      user: { id: "u2", name: "Ana", email: "ana@mail.com", phone: "11988887777", avatarUrl: null, memberSince: new Date() },
      roles: ["cliente", "owner"],
    };
    const LUCAS: Session = { ...SESSAO, token: valido };

    const duasContas = async () => {
      const m = montar();
      m.fonte.login.mockResolvedValueOnce(LUCAS).mockResolvedValueOnce(ANA);
      m.fonte.refreshToken.mockImplementation(async () => m.sessao.getSession() as Session);
      await m.casos.login({ email: "lucas@mail.com", password: "12345678" });
      // "Adicionar outra conta": entra na Ana sem sair do Lucas.
      await m.casos.login({ email: "ana@mail.com", password: "12345678" });
      return m;
    };

    it("lista as contas salvas, a em uso primeiro", async () => {
      const { casos } = await duasContas();
      const lista = await casos.listAccounts();
      expect(lista.map((c) => [c.name, c.active, c.needsLogin])).toEqual([
        ["Ana", true, false],
        ["Lucas", false, false],
      ]);
    });

    it("troca de conta sem sair da outra e renova os papéis", async () => {
      const { casos, fonte, armazenamento } = await duasContas();
      const sessao = await casos.switchAccount("u1");
      expect(sessao.user.name).toBe("Lucas");
      expect(casos.getSession()?.user.id).toBe("u1");
      expect(fonte.refreshToken).toHaveBeenCalled();
      expect(armazenamento.save).toHaveBeenLastCalledWith(expect.objectContaining({ user: expect.objectContaining({ id: "u1" }) }));
      expect((await casos.listAccounts()).map((c) => c.name)).toEqual(["Lucas", "Ana"]);
    });

    it("conta salva com token vencido pede para entrar de novo", async () => {
      const { casos, armazenamento } = await duasContas();
      await armazenamento.saveAccount({ ...LUCAS, token: jwt(Math.floor(Date.now() / 1000) - 60) });
      expect((await casos.listAccounts()).find((c) => c.userId === "u1")?.needsLogin).toBe(true);
      await expect(casos.switchAccount("u1")).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });
      expect(casos.getSession()?.user.id).toBe("u2");
    });

    it("token recusado pela API: a conta fica na lista pedindo para entrar de novo", async () => {
      const { casos, sessao } = await duasContas();
      sessao.expire();
      await Promise.resolve();
      const lista = await casos.listAccounts();
      expect(lista.find((c) => c.userId === "u2")?.needsLogin).toBe(true);
      expect(lista.find((c) => c.userId === "u1")?.needsLogin).toBe(false);
    });

    it("remove uma conta que não está em uso; a em uso não sai por aqui", async () => {
      const { casos } = await duasContas();
      await expect(casos.removeAccount("u2")).rejects.toBeInstanceOf(DomainError);
      await casos.removeAccount("u1");
      expect((await casos.listAccounts()).map((c) => c.userId)).toEqual(["u2"]);
    });

    it("sair da conta em uso passa para a outra salva; sem outra, volta para a entrada", async () => {
      const { casos } = await duasContas();
      const proxima = await casos.signOut();
      expect(proxima?.user.id).toBe("u1");
      expect((await casos.listAccounts()).map((c) => c.userId)).toEqual(["u1"]);
      expect(await casos.signOut()).toBeNull();
      expect(casos.getSession()).toBeNull();
      expect(await casos.listAccounts()).toEqual([]);
    });

    it("quem já estava logado antes desta versão entra na lista ao abrir o app", async () => {
      const { armazenamento, google, fonte } = montar();
      await armazenamento.save(LUCAS);
      const casos = new AuthUseCases(fonte, new MemoryAuthSessionService(), armazenamento, google);
      await casos.restoreSession();
      expect(armazenamento.saveAccount).toHaveBeenCalledWith(LUCAS);
    });
  });
});
