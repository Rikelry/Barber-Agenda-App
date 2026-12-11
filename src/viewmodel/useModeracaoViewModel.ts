// Moderação (só administradores), em três abas: barbearias novas em análise, que o administrador
// aprova ou recusa com motivo (issue #30); denúncias dos clientes, que ele descarta ou resolve
// com um aviso, bloqueio ou banimento; e as bloqueadas ou banidas, para reativar (issue #47).

import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { moderationUseCases } from "@/di/container";
import { REJECTION_REASON_MAX_LENGTH, type Barbershop, type BarbershopForReview } from "@/model/entities/barbershop";
import { guidelineLabel, type BarbershopReport, type SanctionedBarbershop } from "@/model/entities/moderation";
import { DomainError, ValidationError } from "@/model/errors";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import {
  mensagemSancao,
  useSancaoViewModel,
  type SancaoActions,
  type SancaoState,
} from "@/viewmodel/useSancaoViewModel";

export type ModeracaoStatus = "loading" | "error" | "empty" | "content";
export type ModeracaoAba = "analise" | "denuncias" | "bloqueadas";

export type ModeracaoState = {
  tab: ModeracaoAba;
  /** Situação da aba aberta. */
  status: ModeracaoStatus;
  /** Barbearias novas em análise. */
  items: BarbershopForReview[];
  /** Denúncias abertas, com o rótulo do motivo. */
  reports: (BarbershopReport & { guidelineLabel: string })[];
  /** Bloqueadas e banidas. */
  sanctioned: SanctionedBarbershop[];
  errorMessage: string | null;
  /** Item com a ação em andamento (aprovar, recusar ou descartar). */
  decidingId: string | null;
  /** Diálogo de recusa aberto para esta barbearia. */
  rejecting: { id: string; name: string } | null;
  reason: string;
  reasonError: string | null;
  reasonMaxLength: number;
  /** Diálogo "Moderar barbearia" (aviso, bloqueio, banimento, reativação). */
  sanction: SancaoState;
  /** Aviso depois de decidir (ou o erro ao tentar). */
  message: string | null;
};

export type ModeracaoActions = {
  setTab: (tab: ModeracaoAba) => void;
  retry: () => void;
  approve: (item: BarbershopForReview) => void;
  askReject: (item: BarbershopForReview) => void;
  setReason: (reason: string) => void;
  dismissReject: () => void;
  confirmReject: () => void;
  /** A denúncia não procede: sai da fila sem sanção. */
  discardReport: (report: BarbershopReport) => void;
  /** Abre o diálogo de moderação para a barbearia. */
  moderate: (barbershop: Barbershop) => void;
  /** Abre a barbearia para conferir fotos, nome e serviços. */
  openBarbershop: (barbershopId: string) => void;
  sanction: SancaoActions;
  dismissMessage: () => void;
  goBack: () => void;
};

const mensagem = (erro: unknown) => (erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");

export function useModeracaoViewModel(
  useCases: IModerationUseCases = moderationUseCases,
): [ModeracaoState, ModeracaoActions] {
  const [podeModerar] = useState(() => useCases.canModerate());
  const [tab, setTabState] = useState<ModeracaoAba>("analise");
  const [status, setStatus] = useState<ModeracaoStatus>(podeModerar ? "loading" : "error");
  const [items, setItems] = useState<BarbershopForReview[]>([]);
  const [reports, setReports] = useState<BarbershopReport[]>([]);
  const [sanctioned, setSanctioned] = useState<SanctionedBarbershop[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    podeModerar ? null : "Só administradores analisam barbearias.",
  );
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReasonState] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const carregar = useCallback(
    (aba: ModeracaoAba) => {
      if (!podeModerar) return;
      const falhou = (erro: unknown) => {
        setErrorMessage(mensagem(erro));
        setStatus("error");
      };
      const pronto = (quantos: number) => {
        setErrorMessage(null);
        setStatus(quantos === 0 ? "empty" : "content");
      };
      if (aba === "analise") {
        useCases.listPending().then((fila) => {
          setItems(fila);
          pronto(fila.length);
        }, falhou);
      } else if (aba === "denuncias") {
        useCases.listReports().then((fila) => {
          setReports(fila);
          pronto(fila.length);
        }, falhou);
      } else {
        useCases.listSanctioned().then((lista) => {
          setSanctioned(lista);
          pronto(lista.length);
        }, falhou);
      }
    },
    [useCases, podeModerar],
  );

  useEffect(() => {
    carregar("analise");
  }, [carregar]);

  // Depois de moderar, a lista da aba muda (denúncias resolvidas, barbearia reativada...).
  const [sanction, sanctionActions] = useSancaoViewModel(useCases, (_atualizada, acao, nome) => {
    setMessage(mensagemSancao(acao, nome));
    carregar(tab);
  });

  // Tira da fila quem já foi decidido, sem recarregar a lista inteira.
  const remover = (id: string) =>
    setItems((atual) => {
      const resto = atual.filter((i) => i.barbershop.id !== id);
      if (resto.length === 0) setStatus("empty");
      return resto;
    });

  return [
    {
      tab,
      status,
      items,
      reports: reports.map((r) => ({ ...r, guidelineLabel: guidelineLabel(r.guideline) })),
      sanctioned,
      errorMessage,
      decidingId,
      rejecting,
      reason,
      reasonError,
      reasonMaxLength: REJECTION_REASON_MAX_LENGTH,
      sanction,
      message,
    },
    {
      setTab: (aba) => {
        if (aba === tab || !podeModerar) return;
        setTabState(aba);
        setStatus("loading");
        carregar(aba);
      },
      retry: () => {
        if (!podeModerar) return;
        setStatus("loading");
        carregar(tab);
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
      discardReport: (report) => {
        if (decidingId) return;
        setDecidingId(report.id);
        useCases
          .dismissReport(report.id)
          .then(
            () => {
              setReports((atual) => {
                const resto = atual.filter((r) => r.id !== report.id);
                if (resto.length === 0) setStatus("empty");
                return resto;
              });
              setMessage("Denúncia descartada.");
            },
            (erro: unknown) => setMessage(mensagem(erro)),
          )
          .finally(() => setDecidingId(null));
      },
      moderate: (barbershop) => sanctionActions.open(barbershop),
      openBarbershop: (barbershopId) => router.push({ pathname: "/barbearia/[id]", params: { id: barbershopId } }),
      sanction: sanctionActions,
      dismissMessage: () => setMessage(null),
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/perfil")),
    },
  ];
}
