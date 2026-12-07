import type { IAuthDataSource } from "@/model/datasources/iAuthDataSource";
import { MAX_SAVED_ACCOUNTS, type Session } from "@/model/entities/session";
import { DomainError, ValidationError } from "@/model/errors";
import type { IAuthSessionService } from "@/model/services/iAuthSessionService";
import type { IGoogleAuthService } from "@/model/services/iGoogleAuthService";
import type { ISessionStorageService } from "@/model/services/iSessionStorageService";
import type {
  AccountOption,
  IAuthUseCases,
  LoginField,
  LoginForm,
  RegisterField,
  RegisterForm,
  ResetPasswordField,
  ResetPasswordForm,
} from "@/usecase/iAuthUseCases";

/** Mesma regra do backend (cadastroSchema e redefinirSenhaSchema). */
export const MIN_PASSWORD = 8;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isValidEmail = (email: string) => EMAIL.test(email.trim());
export const onlyDigits = (text: string) => text.replace(/\D/g, "");

/** O JWT já passou do `exp`? Lê só o payload (sem validar assinatura: quem valida é a API). */
export const tokenExpirado = (token: string, agora: Date = new Date()): boolean => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return false;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json) as { exp?: unknown };
    return typeof exp === "number" && exp * 1000 <= agora.getTime();
  } catch {
    return false;
  }
};

const falhaSeHouver = <C extends string>(erros: Partial<Record<C, string>>) => {
  if (Object.keys(erros).length > 0) throw new ValidationError<C>(erros);
};

const errosDeSenha = (senha: string, confirmacao: string, campo: string, confirmacaoCampo: string) => {
  const erros: Record<string, string> = {};
  if (senha.length < MIN_PASSWORD) erros[campo] = `A senha precisa de pelo menos ${MIN_PASSWORD} caracteres.`;
  if (confirmacao !== senha) erros[confirmacaoCampo] = "As senhas não coincidem.";
  return erros;
};

export class AuthUseCases implements IAuthUseCases {
  constructor(
    private readonly dataSource: IAuthDataSource,
    private readonly session: IAuthSessionService,
    private readonly storage: ISessionStorageService,
    private readonly google: IGoogleAuthService,
  ) {
    // Sessão expirada: apaga também a cópia guardada no aparelho, para não voltar ao abrir o app.
    // A conta continua na lista de "Trocar de conta", pedindo para entrar de novo.
    this.session.onExpired(() => {
      const id = this.contaEmUso;
      this.contaEmUso = null;
      void this.storage.save(null);
      if (id) void this.storage.forgetAccountToken(id);
    });
  }

  /** Id da conta em uso (a sessão já vem nula quando o aviso de expirada chega). */
  private contaEmUso: string | null = null;

  private readonly ouvintesDeConta = new Set<(userId: string | null) => void>();

  private usar(sessao: Session | null): void {
    const antes = this.contaEmUso;
    this.contaEmUso = sessao?.user.id ?? null;
    this.session.setSession(sessao);
    if (antes !== this.contaEmUso) this.ouvintesDeConta.forEach((ouvinte) => ouvinte(this.contaEmUso));
  }

  onAccountChange(listener: (userId: string | null) => void): () => void {
    this.ouvintesDeConta.add(listener);
    return () => {
      this.ouvintesDeConta.delete(listener);
    };
  }

  /** Guarda como sessão em uso e como conta salva; passa do limite, sai a usada há mais tempo. */
  private async lembrar(sessao: Session): Promise<void> {
    await this.storage.save(sessao);
    await this.storage.saveAccount(sessao);
    const contas = await this.storage.listAccounts();
    for (const sobra of contas.slice(MAX_SAVED_ACCOUNTS)) await this.storage.removeAccount(sobra.userId);
  }

  onSessionExpired(listener: () => void): () => void {
    return this.session.onExpired(listener);
  }

  getSession(): Session | null {
    return this.session.getSession();
  }

  needsProfileCompletion(): boolean {
    const sessao = this.session.getSession();
    return sessao !== null && onlyDigits(sessao.user.phone ?? "").length < 10;
  }

  async restoreSession(): Promise<Session | null> {
    const atual = this.session.getSession();
    if (atual) return atual;
    const salva = await this.storage.load();
    // Token guardado já vencido: nem tenta usar, a pessoa entra de novo.
    if (salva && tokenExpirado(salva.token)) {
      await this.storage.save(null);
      await this.storage.forgetAccountToken(salva.user.id);
      return null;
    }
    if (salva) {
      this.usar(salva);
      // Quem já estava logado antes das contas salvas entra na lista.
      const contas = await this.storage.listAccounts();
      if (!contas.some((c) => c.userId === salva.user.id)) await this.storage.saveAccount(salva);
    }
    return salva;
  }

  async login(form: LoginForm): Promise<Session> {
    const erros: Partial<Record<LoginField, string>> = {};
    if (!isValidEmail(form.email)) erros.email = "Informe um e-mail válido.";
    if (!form.password) erros.password = "Digite a sua senha.";
    falhaSeHouver(erros);

    const sessao = await this.dataSource.login(form.email.trim().toLowerCase(), form.password);
    this.usar(sessao);
    await this.lembrar(sessao);
    return sessao;
  }

  async loginWithGoogle(): Promise<Session> {
    const credencial = await this.google.signIn();
    const sessao = await this.dataSource.loginWithGoogle(credencial.idToken);
    this.usar(sessao);
    await this.lembrar(sessao);
    return sessao;
  }

  async register(form: RegisterForm): Promise<Session> {
    const telefone = onlyDigits(form.phone);
    const erros: Partial<Record<RegisterField, string>> = {
      ...(errosDeSenha(form.password, form.confirmPassword, "password", "confirmPassword") as Partial<
        Record<RegisterField, string>
      >),
    };
    if (form.name.trim().length < 3) erros.name = "Informe o nome completo.";
    if (!isValidEmail(form.email)) erros.email = "Informe um e-mail válido.";
    if (telefone.length < 10 || telefone.length > 11) erros.phone = "Informe o telefone com DDD.";
    falhaSeHouver(erros);

    const email = form.email.trim().toLowerCase();
    await this.dataSource.register({ name: form.name.trim(), email, phone: telefone, password: form.password });
    return this.login({ email, password: form.password });
  }

  async requestPasswordReset(email: string): Promise<void> {
    if (!isValidEmail(email)) throw new ValidationError({ email: "Informe um e-mail válido." });
    await this.dataSource.requestPasswordReset(email.trim().toLowerCase());
  }

  async resetPassword(token: string, form: ResetPasswordForm): Promise<void> {
    if (!token) {
      throw new DomainError("Link de redefinição inválido. Peça um novo link.", "INVALID_DATA");
    }
    falhaSeHouver<ResetPasswordField>(
      errosDeSenha(form.newPassword, form.confirmPassword, "newPassword", "confirmPassword") as Partial<
        Record<ResetPasswordField, string>
      >,
    );
    await this.dataSource.resetPassword(token, form.newPassword);
  }

  async refreshSession(): Promise<Session | null> {
    if (!this.session.getSession()) return null;
    const nova = await this.dataSource.refreshToken();
    this.usar(nova);
    await this.lembrar(nova);
    return nova;
  }

  logout(): void {
    const id = this.contaEmUso ?? this.session.getSession()?.user.id ?? null;
    this.usar(null);
    void this.storage.save(null);
    // Sai desta conta só: as outras contas salvas continuam no aparelho.
    if (id) void this.storage.removeAccount(id);
    // Sai também da conta Google do aparelho: no próximo "Continuar com Google" a pessoa escolhe a conta.
    void this.google.signOut().catch(() => undefined);
  }

  async signOut(): Promise<Session | null> {
    const id = this.contaEmUso ?? this.session.getSession()?.user.id ?? null;
    this.usar(null);
    await this.storage.save(null);
    if (id) await this.storage.removeAccount(id);
    void this.google.signOut().catch(() => undefined);
    for (const conta of await this.storage.listAccounts()) {
      const sessao = await this.storage.loadAccount(conta.userId);
      if (sessao && !tokenExpirado(sessao.token)) return this.switchAccount(conta.userId);
    }
    return null;
  }

  async listAccounts(): Promise<AccountOption[]> {
    const atual = this.session.getSession();
    const contas = await this.storage.listAccounts();
    if (atual && !contas.some((c) => c.userId === atual.user.id)) {
      const { id, name, email, avatarUrl } = atual.user;
      contas.unshift({ userId: id, name, email, avatarUrl });
    }
    const opcoes = await Promise.all(
      contas.map(async (c): Promise<AccountOption> => {
        const active = c.userId === atual?.user.id;
        const sessao = active ? atual : await this.storage.loadAccount(c.userId);
        return { ...c, active, needsLogin: !active && (!sessao || tokenExpirado(sessao.token)) };
      }),
    );
    return [...opcoes.filter((o) => o.active), ...opcoes.filter((o) => !o.active)];
  }

  async switchAccount(userId: string): Promise<Session> {
    const atual = this.session.getSession();
    if (atual?.user.id === userId) return atual;
    const salva = await this.storage.loadAccount(userId);
    if (!salva || tokenExpirado(salva.token)) {
      await this.storage.forgetAccountToken(userId);
      throw new DomainError("A sessão dessa conta expirou. Entre de novo.", "REAUTH_REQUIRED");
    }
    this.usar(salva);
    await this.lembrar(salva);
    // Papéis podem ter mudado desde a última vez (ex.: virou dono); sem rede, segue com os guardados.
    await this.refreshSession().catch(() => undefined);
    return this.session.getSession() ?? salva;
  }

  async removeAccount(userId: string): Promise<void> {
    if (this.session.getSession()?.user.id === userId) {
      throw new DomainError("Para tirar a conta em uso, use Sair da conta.", "INVALID_DATA");
    }
    await this.storage.removeAccount(userId);
  }
}
