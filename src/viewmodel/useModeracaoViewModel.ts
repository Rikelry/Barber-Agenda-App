// Barbearias em análise (issue #30): o administrador aprova ou recusa, com motivo, as barbearias
// novas antes de elas aparecerem para os clientes.

import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { moderationUseCases } from "@/di/container";
import { REJECTION_REASON_MAX_LENGTH, type BarbershopForReview } from "@/model/entities/barbershop";
import { DomainError, ValidationError } from "@/model/errors";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";

export type ModeracaoStatus = "loading" | "error" | "empty" | "content";

export type ModeracaoState = {
  status: ModeracaoStatus;
  items: BarbershopForReview[];
  errorMessage: string | null;
  /** Barbearia com a ação em andamento (aprovar ou recusar). */
  decidingId: string | null;
  /** Diálogo de recusa aberto para esta barbearia. */
  rejecting: { id: string; name: string } | null;
  reason: string;
  reasonError: string | null;
  reasonMaxLength: number;
  /** Aviso depois de decidir (ou o erro ao tentar). */
  message: string | null;
};

export type ModeracaoActions = {
  retry: () => void;
  approve: (item: BarbershopForReview) => void;
  askReject: (item: BarbershopForReview) => void;
  setReason: (reason: string) => void;
  dismissReject: () => void;
  confirmReject: () => void;
  dismissMessage: () => void;
  goBack: () => void;
};

const mensagem = (erro: unknown) => (erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");

export function useModeracaoViewModel(
  useCases: IModerationUseCases = moderationUseCases,
): [ModeracaoState, ModeracaoActions] {
  const [podeModerar] = useState(() => useCases.canModerate());
  const [status, setStatus] = useState<ModeracaoStatus>(podeModerar ? "loading" : "error");
  const [items, setItems] = useState<BarbershopForReview[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    podeModerar ? null : "Só administradores analisam barbearias.",
  );
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReasonState] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const carregar = useCallback(() => {
    if (!podeModerar) return;
    useCases.listPending().then(
      (fila) => {
        setItems(fila);
        setErrorMessage(null);
        setStatus(fila.length === 0 ? "empty" : "content");
      },
      (erro: unknown) => {
        setErrorMessage(mensagem(erro));
        setStatus("error");
      },
    );
  }, [useCases, podeModerar]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Tira da fila quem já foi decidido, sem recarregar a lista inteira.
  const remover = (id: string) =>
    setItems((atual) => {
      const resto = atual.filter((i) => i.barbershop.id !== id);
      if (resto.length === 0) setStatus("empty");
      return resto;
    });

  return [
    {
      status,
      items,
      errorMessage,
      decidingId,
      rejecting,
      reason,
      reasonError,
      reasonMaxLength: REJECTION_REASON_MAX_LENGTH,
      message,
    },
    {
      retry: () => {
        if (!podeModerar) return;
        setStatus("loading");
        carregar();
      },
      approve: (item) => {
        if (decidingId) return;
        setDecidingId(item.barbershop.id);
        useCases
          .approve(item.barbershop.id)
          .then(
            () => {
              remover(item.barbershop.id);
              setMessage(`${item.barbershop.name} foi aprovada e já aparece para os clientes.`);
            },
            (erro: unknown) => setMessage(mensagem(erro)),
          )
          .finally(() => setDecidingId(null));
      },
      askReject: (item) => {
        setRejecting({ id: item.barbershop.id, name: item.barbershop.name });
        setReasonState("");
        setReasonError(null);
      },
      setReason: (texto) => {
        setReasonState(texto);
        setReasonError(null);
      },
      // Enquanto recusa, o diálogo não fecha.
      dismissReject: () => {
        if (decidingId) return;
        setRejecting(null);
        setReasonError(null);
      },
      confirmReject: () => {
        if (!rejecting || decidingId) return;
        const alvo = rejecting;
        setDecidingId(alvo.id);
        useCases
          .reject(alvo.id, reason)
          .then(
            () => {
              remover(alvo.id);
              setRejecting(null);
              setMessage(`${alvo.name} foi recusada. O dono vai ver o motivo.`);
            },
            (erro: unknown) => {
              if (erro instanceof ValidationError) setReasonError(erro.fields.reason ?? erro.message);
              else setReasonError(mensagem(erro));
            },
          )
          .finally(() => setDecidingId(null));
      },
      dismissMessage: () => setMessage(null),
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/perfil")),
    },
  ];
}
