import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { authUseCases, ownerUseCases, portfolioUseCases } from "@/di/container";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import { DomainError } from "@/model/errors";
import type { IAuthUseCases } from "@/usecase/iAuthUseCases";
import type { IOwnerUseCases } from "@/usecase/iOwnerUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";

export type FotoPortfolioStatus = "loading" | "error" | "content";

export type FotoPortfolioState = {
  status: FotoPortfolioStatus;
  photo: PortfolioPhoto | null;
  /** Aberta do "Meu portfólio". */
  mine: boolean;
  /** Excluir aparece para quem publicou e para o dono da barbearia do profissional (modera a equipe). */
  canRemove: boolean;
  /** Denunciar aparece para quem não pode excluir (foto de outra pessoa). */
  canReport: boolean;
  confirmingRemove: boolean;
  removing: boolean;
  confirmingReport: boolean;
  reporting: boolean;
  /** Denúncia enviada: mostra o agradecimento no lugar do botão. */
  reported: boolean;
  errorMessage: string | null;
};

export type FotoPortfolioActions = {
  retry: () => void;
  /** Agenda o serviço da foto com o mesmo profissional; sem serviço, abre a barbearia. */
  askRemove: () => void;
  dismissRemove: () => void;
  confirmRemove: () => void;
  askReport: () => void;
  dismissReport: () => void;
  confirmReport: () => void;
  goBack: () => void;
};

const mensagem = (erro: unknown) => (erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");

export function useFotoPortfolioViewModel(
  useCases: IPortfolioUseCases = portfolioUseCases,
  auth: IAuthUseCases = authUseCases,
  owner: IOwnerUseCases = ownerUseCases,
): [FotoPortfolioState, FotoPortfolioActions] {
  const params = useLocalSearchParams<{ id: string; professionalId: string; mine?: string }>();
  const [status, setStatus] = useState<FotoPortfolioStatus>("loading");
  const [photo, setPhoto] = useState<PortfolioPhoto | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [donoDaBarbearia, setDonoDaBarbearia] = useState(false);
  const [confirmingReport, setConfirmingReport] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const mine = params.mine === "1";

  const carregar = useCallback(() => {
    useCases.getPhoto(params.professionalId, params.id).then(
      (foto) => {
        setPhoto(foto);
        setErrorMessage(null);
        setStatus("content");
      },
      (erro: unknown) => {
        setErrorMessage(mensagem(erro));
        setStatus("error");
      },
    );
  }, [params.id, params.professionalId, useCases]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Dono da barbearia da foto pode excluí-la (moderação da equipe). Se a lista falhar, só não mostra.
  const barbershopId = photo?.barbershopId;
  useEffect(() => {
    if (mine || !barbershopId || !auth.getSession()?.roles.includes("owner")) return;
    owner.listMyBarbershops().then(
      (minhas) => setDonoDaBarbearia(minhas.some((m) => m.barbershop.id === barbershopId)),
      () => setDonoDaBarbearia(false),
    );
  }, [auth, barbershopId, mine, owner]);

  const voltar = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return [
    {
      status,
      photo,
      mine,
      canRemove: mine || donoDaBarbearia,
      canReport: !mine && !donoDaBarbearia,
      confirmingRemove,
      removing,
      confirmingReport,
      reporting,
      reported,
      errorMessage,
    },
    {
      retry: () => {
        setStatus("loading");
        carregar();
      },
      askRemove: () => setConfirmingRemove(true),
      dismissRemove: () => setConfirmingRemove(false),
      confirmRemove: () => {
        if (!photo || removing) return;
        setRemoving(true);
        useCases
          .remove(photo.id)
          .then(voltar, (erro: unknown) => setErrorMessage(mensagem(erro)))
          .finally(() => {
            setRemoving(false);
            setConfirmingRemove(false);
          });
      },
      askReport: () => {
        setErrorMessage(null);
        setConfirmingReport(true);
      },
      dismissReport: () => setConfirmingReport(false),
      confirmReport: () => {
        if (!photo || reporting) return;
        setReporting(true);
        useCases
          .report(photo.id)
          .then(
            () => setReported(true),
            (erro: unknown) => setErrorMessage(mensagem(erro)),
          )
          .finally(() => {
            setReporting(false);
            setConfirmingReport(false);
          });
      },
      goBack: voltar,
    },
  ];
}
