import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";

import { barbershopUseCases, mapsService, moderationUseCases, portfolioUseCases } from "@/di/container";
import { GUIDELINES, REPORT_DESCRIPTION_MAX_LENGTH, type Guideline } from "@/model/entities/moderation";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { Professional } from "@/model/entities/professional";
import { DomainError, ValidationError } from "@/model/errors";
import type { IMapsService } from "@/model/services/iMapsService";
import type { BarbershopDetail, IBarbershopUseCases } from "@/usecase/iBarbershopUseCases";
import type { IModerationUseCases } from "@/usecase/iModerationUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";
import {
  mensagemSancao,
  useSancaoViewModel,
  type SancaoActions,
  type SancaoState,
} from "@/viewmodel/useSancaoViewModel";

export type DetalheBarbeariaStatus = "loading" | "error" | "content";
export type DetalheBarbeariaAba = "servicos" | "profissionais";

/** Diálogo "Denunciar barbearia" (issue #47). */
export type DenunciaState = {
  open: boolean;
  reasons: { value: Guideline; label: string }[];
  reason: Guideline | null;
  reasonError: string | null;
  /** Só com o motivo "Outro". */
  showDescription: boolean;
  description: string;
  descriptionError: string | null;
  descriptionMaxLength: number;
  sending: boolean;
};

export type DetalheBarbeariaState = {
  status: DetalheBarbeariaStatus;
  detail: BarbershopDetail | null;
  tab: DetalheBarbeariaAba;
  /** Trabalhos da equipe (portfólio dos profissionais da barbearia). */
  photos: PortfolioPhoto[];
  /** Profissional escolhido na aba Profissionais; o Agendar já abre com ele. */
  selectedProfessional: Professional | null;
  errorMessage: string | null;
  /**
   * Botão no topo direito: Denunciar (quem não é o dono, issue #47) ou Moderar (administrador).
   * Depois de denunciar, some.
   */
  headerAction: "report" | "moderate" | null;
  report: DenunciaState;
  sanction: SancaoState;
  /** Aviso depois de denunciar ou moderar. */
  message: string | null;
  /**
   * Barbearia fora do app (em análise, recusada, bloqueada ou banida): só o dono e o
   * administrador chegam aqui, e veem a situação no topo. O admin tem um texto próprio.
   */
  moderationNotice: {
    status: "pendente" | "rejeitada" | "bloqueada" | "banida";
    reason: string | null;
    description: string | undefined;
  } | null;
};

export type DetalheBarbeariaActions = {
  setTab: (tab: DetalheBarbeariaAba) => void;
  retry: () => void;
  goBack: () => void;
  openBarber: (professional: Professional) => void;
  /** Escolhe o profissional e volta para os serviços, para agendar com ele. */
  selectProfessional: (professional: Professional) => void;
  clearProfessional: () => void;
  /** Abre o novo agendamento com o serviço (e o profissional, se escolhido). */
  book: (serviceId: string) => void;
  openPhoto: (photo: PortfolioPhoto) => void;
  /** "Ver todos" dos trabalhos da equipe. */
  openAllPhotos: () => void;
  /** Abre o endereço da barbearia no app de mapas. */
  openMap: () => void;
  /** Toque no botão do topo direito: abre a denúncia ou a moderação. */
  pressHeaderAction: () => void;
  selectReportReason: (reason: Guideline) => void;
  setReportDescription: (text: string) => void;
  dismissReport: () => void;
  submitReport: () => void;
  sanction: SancaoActions;
  dismissMessage: () => void;
};

export function useDetalheBarbeariaViewModel(
  useCases: IBarbershopUseCases = barbershopUseCases,
  portfolio: IPortfolioUseCases = portfolioUseCases,
  maps: IMapsService = mapsService,
  moderation: IModerationUseCases = moderationUseCases,
): [DetalheBarbeariaState, DetalheBarbeariaActions] {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [status, setStatus] = useState<DetalheBarbeariaStatus>("loading");
  const [detail, setDetail] = useState<BarbershopDetail | null>(null);
  const [tab, setTab] = useState<DetalheBarbeariaAba>("servicos");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photos, setPhotos] = useState<PortfolioPhoto[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState<Professional | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<Guideline | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reported, setReported] = useState(false);
  const [podeModerar] = useState(() => moderation.canModerate());
  const [sanction, sanctionActions] = useSancaoViewModel(moderation, (atualizada, acao, nome) => {
    // A situação nova (ex.: bloqueada) vale para as próximas ações do admin nesta tela.
    setDetail((atual) => (atual ? { ...atual, barbershop: { ...atual.barbershop, ...atualizada } } : atual));
    setMessage(mensagemSancao(acao, nome));
  });

  useEffect(() => {
    // Sem fotos (ou se falhar), a seção mostra o estado vazio.
    if (id) portfolio.listByBarbershop(id).then(setPhotos, () => setPhotos([]));
  }, [id, portfolio]);
  const pedido = useRef(0);

  const carregar = useCallback(() => {
    const atual = ++pedido.current;
    useCases.getBarbershopDetail(id).then(
      (dados) => {
        if (atual !== pedido.current) return;
        setDetail(dados);
        setErrorMessage(null);
        setStatus("content");
      },
      (erro: unknown) => {
        if (atual !== pedido.current) return;
        setErrorMessage(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
        setStatus("error");
      },
    );
  }, [id, useCases]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // A foto ocupa o topo, atrás da barra de status: ícones claros enquanto a tela está aberta.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("auto");
    }, []),
  );

  const headerAction =
    status !== "content" || !detail
      ? null
      : podeModerar
        ? "moderate"
        : !reported && useCases.canReport(detail.barbershop)
          ? "report"
          : null;

  const situacao = detail?.barbershop.moderationStatus;
  const moderationNotice =
    detail && situacao && situacao !== "aprovada"
      ? {
          status: situacao,
          reason: situacao === "pendente" ? null : detail.barbershop.rejectionReason ?? null,
          description: podeModerar
            ? situacao === "pendente"
              ? "Ainda não aparece para os clientes. Aprove ou recuse em Moderação."
              : "Não aparece para os clientes nem recebe agendamentos. Use o escudo no topo para reativar ou mudar a sanção."
            : undefined,
        }
      : null;

  return [
    {
      status,
      detail,
      tab,
      photos,
      selectedProfessional,
      errorMessage,
      headerAction,
      report: {
        open: reportOpen,
        reasons: GUIDELINES,
        reason,
        reasonError,
        showDescription: reason === "outro",
        description,
        descriptionError,
        descriptionMaxLength: REPORT_DESCRIPTION_MAX_LENGTH,
        sending,
      },
      sanction,
      message,
      moderationNotice,
    },
    {
      setTab,
      retry: () => {
        setStatus("loading");
        carregar();
      },
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/")),
      openBarber: (professional) =>
        router.push({
          pathname: "/barbeiro/[id]",
          params: { id: professional.id, barbershopId: professional.barbershopId },
        }),
      selectProfessional: (professional) => {
        setSelectedProfessional(professional);
        setTab("servicos");
      },
      clearProfessional: () => setSelectedProfessional(null),
      book: (serviceId) =>
        router.push({
          pathname: "/agendamento/novo",
          params: {
            barbershopId: id,
            serviceId,
            ...(selectedProfessional && { professionalId: selectedProfessional.id }),
          },
        }),
      openPhoto: (foto) =>
        router.push({ pathname: "/portfolio/[id]", params: { id: foto.id, professionalId: foto.professionalId } }),
      openAllPhotos: () => router.push({ pathname: "/inspiracoes", params: { barbershopId: id } }),
      openMap: () => {
        const endereco = detail?.barbershop.address.trim();
        // Sem app de mapas nem navegador, não há o que fazer: o toque só não abre nada.
        if (endereco) maps.openAddress(endereco).catch(() => undefined);
      },
      pressHeaderAction: () => {
        if (!detail) return;
        if (headerAction === "moderate") {
          sanctionActions.open(detail.barbershop);
          return;
        }
        setReason(null);
        setReasonError(null);
        setDescription("");
        setDescriptionError(null);
        setReportOpen(true);
      },
      selectReportReason: (motivo) => {
        setReason(motivo);
        setReasonError(null);
        setDescriptionError(null);
      },
      setReportDescription: (texto) => {
        setDescription(texto);
        setDescriptionError(null);
      },
      // Enquanto envia, o diálogo não fecha (não dá para enviar duas vezes).
      dismissReport: () => {
        if (!sending) setReportOpen(false);
      },
      submitReport: () => {
        if (!detail || sending) return;
        setSending(true);
        useCases
          .reportBarbershop(detail.barbershop.id, reason, description)
          .then(
            () => {
              setReportOpen(false);
              setReported(true);
              setMessage("Denúncia enviada. A equipe do Barber Agenda vai analisar. Obrigado por avisar.");
            },
            (erro: unknown) => {
              if (erro instanceof ValidationError) {
                setReasonError(erro.fields.guideline ?? null);
                setDescriptionError(erro.fields.description ?? null);
              } else {
                setDescriptionError(null);
                setReasonError(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
              }
            },
          )
          .finally(() => setSending(false));
      },
      sanction: sanctionActions,
      dismissMessage: () => setMessage(null),
    },
  ];
}
