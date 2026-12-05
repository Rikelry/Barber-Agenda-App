import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";

import { authUseCases, notificationUseCases } from "@/di/container";
import { DomainError, ValidationError } from "@/model/errors";
import type { IAuthUseCases, LoginField, LoginForm } from "@/usecase/iAuthUseCases";
import type { INotificationUseCases } from "@/usecase/iNotificationUseCases";

/** O que o sheet de entrada mostra: recolhido (só "Entrar"), as duas opções ou o formulário de e-mail. */
export type LoginMode = "recolhido" | "inicio" | "email";

export type LoginState = {
  mode: LoginMode;
  form: LoginForm;
  fieldErrors: Partial<Record<LoginField, string>>;
  loading: boolean;
  /** Login com Google em andamento (seletor de contas aberto ou validando no servidor). */
  googleLoading: boolean;
  /** Erro geral (credenciais, rede, Google), mostrado num Snackbar. */
  errorMessage: string | null;
};

export type LoginActions = {
  /** Expande o sheet com as duas opções de entrar. */
  expand: () => void;
  /** Recolhe o sheet de volta ao botão "Entrar". */
  collapse: () => void;
  /** Mostra o formulário de e-mail no mesmo sheet. */
  openEmail: () => void;
  /** Volta para as duas opções de entrada. */
  back: () => void;
  dismissError: () => void;
  setField: (field: LoginField, value: string) => void;
  submit: () => void;
  loginWithGoogle: () => void;
  goRecoverPassword: () => void;
  goRegister: () => void;
};

export function useLoginViewModel(
  auth: IAuthUseCases = authUseCases,
  notifications: INotificationUseCases = notificationUseCases,
): [LoginState, LoginActions] {
  const [mode, setMode] = useState<LoginMode>("recolhido");
  const [form, setForm] = useState<LoginForm>({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<LoginField, string>>>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  // Chegou aqui porque o token expirou (useSessaoViewModel): avisa por que precisa entrar de novo.
  const { sessao } = useLocalSearchParams<{ sessao?: string }>();
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    sessao === "expirada" ? "Sua sessão expirou. Entre de novo." : null,
  );

  const submit = () => {
    if (loading || googleLoading) return;
    setLoading(true);
    setErrorMessage(null);
    auth
      .login(form)
      .then(
        () => router.replace("/"),
        (erro: unknown) => {
          if (erro instanceof ValidationError) setFieldErrors(erro.fields);
          else setErrorMessage(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
        },
      )
      .finally(() => setLoading(false));
  };

  const loginWithGoogle = () => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setErrorMessage(null);
    auth
      .loginWithGoogle()
      .then(
        // Primeiro login com Google: a conta nasce sem telefone e completa o cadastro antes do Início.
        () => router.replace(auth.needsProfileCompletion() ? "/completar-cadastro" : "/"),
        (erro: unknown) =>
          setErrorMessage(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo."),
      )
      .finally(() => setGoogleLoading(false));
  };

  const dismissError = useCallback(() => setErrorMessage(null), []);

  // Sem sessão, o app abre aqui: pede a permissão de notificação (o sistema só mostra uma vez).
  useEffect(() => {
    notifications.requestPermission();
  }, [notifications]);

  // A tela de entrada é escura: ícones claros na barra de status só enquanto ela está aberta.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("auto");
    }, []),
  );

  return [
    { mode, form, fieldErrors, loading, googleLoading, errorMessage },
    {
      expand: () => {
        if (mode === "recolhido") setMode("inicio");
      },
      collapse: () => {
        if (loading || googleLoading) return;
        setFieldErrors({});
        setErrorMessage(null);
        setMode("recolhido");
      },
      openEmail: () => {
        setErrorMessage(null);
        setMode("email");
      },
      back: () => {
        if (loading) return;
        setFieldErrors({});
        setErrorMessage(null);
        setMode("inicio");
      },
      dismissError,
      setField: (field, value) => {
        setForm((atual) => ({ ...atual, [field]: value }));
        setFieldErrors((atual) => ({ ...atual, [field]: undefined }));
        setErrorMessage(null);
      },
      submit,
      loginWithGoogle,
      goRecoverPassword: () => router.push("/recuperar-senha"),
      goRegister: () => router.push("/cadastro"),
    },
  ];
}
