// Diálogo "Moderar barbearia" (issue #47, só administradores): aviso, bloqueio, banimento ou
// reativação, com a diretriz violada e a mensagem ao dono. Usado no detalhe da barbearia e na
// tela de Moderação.

import { useState } from "react";

import type { Barbershop } from "@/model/entities/barbershop";
import {
  GUIDELINES,
  SANCTION_MESSAGE_MAX_LENGTH,
  type Guideline,
  type SanctionAction,
} from "@/model/entities/moderation";
import { DomainError, ValidationError } from "@/model/errors";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";

export type SancaoOpcao = {
  value: SanctionAction;
  label: string;
  confirmLabel: string;
  description: string;
  destructive: boolean;
  requiresGuideline: boolean;
};

const OPCOES: Record<SanctionAction, SancaoOpcao> = {
  aviso: {
    value: "aviso",
    label: "Dar aviso",
    confirmLabel: "Enviar aviso",
    description: "o dono recebe o aviso por e-mail e na Gestão. A barbearia continua no app.",
    destructive: false,
    requiresGuideline: true,
  },
  bloqueio: {
    value: "bloqueio",
    label: "Bloquear",
    confirmLabel: "Bloquear",
    description: "sai da busca e para de receber agendamentos até você reativar.",
    destructive: true,
    requiresGuideline: true,
  },
  banimento: {
    value: "banimento",
    label: "Banir",
    confirmLabel: "Banir",
    description: "sai do app de vez e o dono não pode mais editá-la.",
    destructive: true,
    requiresGuideline: true,
  },
  reativacao: {
    value: "reativacao",
    label: "Reativar",
    confirmLabel: "Reativar",
    description: "volta a aparecer para os clientes e a receber agendamentos.",
    destructive: false,
    requiresGuideline: false,
  },
};

/** Aviso que aparece depois de aplicar a ação. */
export const mensagemSancao = (action: SanctionAction, nome: string): string =>
  ({
    aviso: `Aviso enviado ao dono de ${nome}.`,
    bloqueio: `${nome} foi bloqueada.`,
    banimento: `${nome} foi banida.`,
    reativacao: `${nome} foi reativada.`,
  })[action];

type Alvo = { id: string; name: string };

export type SancaoState = {
  /** Barbearia com o diálogo aberto. */
  target: Alvo | null;
  options: SancaoOpcao[];
  action: SanctionAction | null;
  guidelines: { value: Guideline; label: string }[];
  guideline: Guideline | null;
  guidelineError: string | null;
  message: string;
  messageError: string | null;
  messageMaxLength: number;
  sending: boolean;
};

export type SancaoActions = {
  open: (barbershop: Barbershop) => void;
  selectAction: (action: SanctionAction) => void;
  selectGuideline: (guideline: Guideline) => void;
  setMessage: (message: string) => void;
  dismiss: () => void;
  confirm: () => void;
};

export function useSancaoViewModel(
  useCases: IModerationUseCases,
  onApplied: (barbershop: Barbershop, action: SanctionAction, name: string) => void,
): [SancaoState, SancaoActions] {
  const [target, setTarget] = useState<Alvo | null>(null);
  const [options, setOptions] = useState<SancaoOpcao[]>([]);
  const [action, setAction] = useState<SanctionAction | null>(null);
  const [guideline, setGuideline] = useState<Guideline | null>(null);
  const [guidelineError, setGuidelineError] = useState<string | null>(null);
  const [message, setMessageState] = useState("");
  const [messageError, setMessageError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  return [
    {
      target,
      options,
      action,
      guidelines: GUIDELINES,
      guideline,
      guidelineError,
      message,
      messageError,
      messageMaxLength: SANCTION_MESSAGE_MAX_LENGTH,
      sending,
    },
    {
      open: (barbershop) => {
        const disponiveis = useCases.availableSanctions(barbershop.moderationStatus).map((a) => OPCOES[a]);
        setTarget({ id: barbershop.id, name: barbershop.name });
        setOptions(disponiveis);
        setAction(disponiveis[0]?.value ?? null);
        setGuideline(null);
        setGuidelineError(null);
        setMessageState("");
        setMessageError(null);
      },
      selectAction: (a) => {
        setAction(a);
        setGuidelineError(null);
        setMessageError(null);
      },
      selectGuideline: (g) => {
        setGuideline(g);
        setGuidelineError(null);
      },
      setMessage: (texto) => {
        setMessageState(texto);
        setMessageError(null);
      },
      // Enquanto envia, o diálogo não fecha.
      dismiss: () => {
        if (!sending) setTarget(null);
      },
      confirm: () => {
        if (!target || !action || sending) return;
        const alvo = target;
        const acao = action;
        setSending(true);
        useCases
          .applySanction(alvo.id, acao, guideline, message)
          .then(
            (atualizada) => {
              setTarget(null);
              onApplied(atualizada, acao, alvo.name);
            },
            (erro: unknown) => {
              if (erro instanceof ValidationError) {
                setGuidelineError(erro.fields.guideline ?? null);
                setMessageError(erro.fields.message ?? null);
              } else {
                setMessageError(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
              }
            },
          )
          .finally(() => setSending(false));
      },
    },
  ];
}
