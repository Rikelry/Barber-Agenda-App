import { router } from "expo-router";
import { useState } from "react";

import { authUseCases, profileUseCases } from "@/di/container";
import { DomainError, ValidationError } from "@/model/errors";
import type { IAuthUseCases } from "@/usecase/iAuthUseCases";
import type { IProfileUseCases } from "@/usecase/iProfileUseCases";
import type { CadastroTipoConta } from "@/viewmodel/useCadastroViewModel";

export type CompletarCadastroState = {
  /** Primeiro nome da conta Google, para o "Olá". */
  firstName: string;
  accountType: CadastroTipoConta;
  phone: string;
  phoneError: string | null;
  saving: boolean;
  errorMessage: string | null;
};

export type CompletarCadastroActions = {
  setAccountType: (tipo: CadastroTipoConta) => void;
  setPhone: (phone: string) => void;
  submit: () => void;
  /** Sai e volta para a tela de entrada (entrou com a conta Google errada). */
  useAnotherAccount: () => void;
};

const mensagem = (erro: unknown) => (erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");

/**
 * Completar cadastro, depois do primeiro login com Google: a conta nasce como cliente e sem
 * telefone. Aqui a pessoa diz como vai usar o app e informa o celular; quem tem barbearia segue
 * para cadastrar a barbearia, e o cliente vai para o Início.
 */
export function useCompletarCadastroViewModel(
  auth: IAuthUseCases = authUseCases,
  profile: IProfileUseCases = profileUseCases,
): [CompletarCadastroState, CompletarCadastroActions] {
  const sessao = auth.getSession();
  const nome = sessao?.user.name ?? "";
  const [accountType, setAccountType] = useState<CadastroTipoConta>("cliente");
  const [phone, setPhoneState] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submit = () => {
    if (saving) return;
    setSaving(true);
    setErrorMessage(null);
    profile
      .completeProfile(nome, phone)
      // A sessão guardada passa a ter o telefone: o app não pede de novo na próxima abertura.
      .then(() => auth.refreshSession().catch(() => null))
      .then(
        () => router.replace(accountType === "dono" ? "/minhas-barbearias/nova" : "/"),
        (erro: unknown) => {
          if (erro instanceof ValidationError) setPhoneError(erro.fields.phone ?? erro.fields.name ?? erro.message);
          else setErrorMessage(mensagem(erro));
        },
      )
      .finally(() => setSaving(false));
  };

  return [
    { firstName: nome.split(" ")[0] ?? "", accountType, phone, phoneError, saving, errorMessage },
    {
      setAccountType,
      setPhone: (valor) => {
        setPhoneState(valor);
        setPhoneError(null);
        setErrorMessage(null);
      },
      submit,
      useAnotherAccount: () => {
        auth.logout();
        router.replace("/login");
      },
    },
  ];
}
