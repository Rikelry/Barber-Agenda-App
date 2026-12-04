import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import { homeUseCases, portfolioUseCases } from "@/di/container";
import type { InspirationGalleryItem, ServiceCategory } from "@/model/entities/highlight";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import { DomainError } from "@/model/errors";
import { SERVICE_CATEGORY_INFO, SERVICE_CATEGORY_ORDER } from "@/usecase/homeUseCases";
import type { IHomeUseCases } from "@/usecase/iHomeUseCases";
import type { IPortfolioUseCases } from "@/usecase/iPortfolioUseCases";

export type InspiracoesStatus = "loading" | "error" | "empty" | "content";

export type InspiracoesState = {
  status: InspiracoesStatus;
  /** "Inspirações" (todas ou por categoria) ou "Trabalhos da equipe" (de uma barbearia). */
  title: string;
  subtitle: string;
  /** Filtro por categoria ativo; null mostra todas. */
  category: ServiceCategory | null;
  /** Chips de categoria ficam visíveis nas Inspirações, não nos trabalhos de uma barbearia. */
  showCategoryFilter: boolean;
  photos: InspirationGalleryItem[];
  errorMessage: string | null;
};

export type InspiracoesActions = {
  selectCategory: (category: ServiceCategory | null) => void;
  retry: () => void;
  open: (photo: InspirationGalleryItem) => void;
  goBack: () => void;
};

const parseCategory = (value?: string): ServiceCategory | null => {
  if (!value) return null;
  return SERVICE_CATEGORY_ORDER.includes(value as ServiceCategory) ? (value as ServiceCategory) : null;
};

const portfolioToGalleryItem = (foto: PortfolioPhoto): InspirationGalleryItem => ({
  id: foto.id,
  imageUrl: foto.imageUrl,
  caption: foto.caption ?? foto.serviceName,
  serviceName: foto.serviceName,
  professionalName: foto.professionalName || null,
  barbershopId: foto.barbershopId,
  professionalId: foto.professionalId,
  categories: [],
  source: "portfolio",
});

/**
 * "Ver todas" e categorias do carrossel de Inspirações do Início (fotos do portfólio e dos
 * serviços, filtráveis por categoria) e "Ver todos" dos trabalhos da equipe no detalhe da
 * barbearia (rota com barbershopId).
 */
export function useInspiracoesViewModel(
  portfolio: IPortfolioUseCases = portfolioUseCases,
  home: IHomeUseCases = homeUseCases,
): [InspiracoesState, InspiracoesActions] {
  const { barbershopId, category: rawCategory } = useLocalSearchParams<{
    barbershopId?: string;
    category?: string;
  }>();
  const [categoryOverride, setCategoryOverride] = useState<{
    routeParam: string | undefined;
    value: ServiceCategory | null;
  } | null>(null);
  const selectedCategory =
    categoryOverride && categoryOverride.routeParam === rawCategory
      ? categoryOverride.value
      : parseCategory(rawCategory);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [allPhotos, setAllPhotos] = useState<InspirationGalleryItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const carregar = useCallback(() => {
    if (barbershopId) {
      portfolio.listByBarbershop(barbershopId).then(
        (lista) => {
          setAllPhotos(lista.map(portfolioToGalleryItem));
          setErrorMessage(null);
          setStatus("ready");
        },
        (erro: unknown) => {
          setErrorMessage(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
          setStatus("error");
        },
      );
      return;
    }

    Promise.allSettled([portfolio.listInspirations(), home.getServiceInspirationImages()]).then(
      ([resPortfolio, resServicos]) => {
        if (resPortfolio.status === "rejected" && resServicos.status === "rejected") {
          const erro = resPortfolio.reason;
          setErrorMessage(erro instanceof DomainError ? erro.message : "Erro inesperado. Tente de novo.");
          setStatus("error");
          return;
        }
        const fotos = resPortfolio.status === "fulfilled" ? resPortfolio.value : [];
        const servicos = resServicos.status === "fulfilled" ? resServicos.value : [];
        setAllPhotos(home.buildInspirationGallery(fotos, servicos));
        setErrorMessage(null);
        setStatus("ready");
      },
    );
  }, [portfolio, home, barbershopId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const photos = useMemo(() => {
    if (barbershopId || !selectedCategory) return allPhotos;
    return allPhotos.filter((item) => item.categories.includes(selectedCategory));
  }, [allPhotos, barbershopId, selectedCategory]);

  const resolvedStatus: InspiracoesStatus =
    status === "loading" ? "loading" : status === "error" ? "error" : photos.length === 0 ? "empty" : "content";

  const categoryInfo = selectedCategory ? SERVICE_CATEGORY_INFO[selectedCategory] : null;
  const title = barbershopId
    ? "Trabalhos da equipe"
    : categoryInfo
      ? `Inspirações · ${categoryInfo.label}`
      : "Inspirações";

  const subtitle = barbershopId
    ? "Cortes e barbas feitos pelos profissionais desta barbearia."
    : categoryInfo
      ? `Imagens de ${categoryInfo.label.toLowerCase()} feitas pelas barbearias e profissionais.`
      : "Cortes, barbas e serviços feitos pelos profissionais das barbearias.";

  return [
    {
      status: resolvedStatus,
      title,
      subtitle,
      category: selectedCategory,
      showCategoryFilter: !barbershopId,
      photos,
      errorMessage,
    },
    {
      selectCategory: (escolhida) => setCategoryOverride({ routeParam: rawCategory, value: escolhida }),
      retry: () => {
        setStatus("loading");
        carregar();
      },
      open: (item) => {
        if (item.source === "portfolio" && item.professionalId) {
          router.push({ pathname: "/portfolio/[id]", params: { id: item.id, professionalId: item.professionalId } });
          return;
        }
        router.push({ pathname: "/barbearia/[id]", params: { id: item.barbershopId } });
      },
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/")),
    },
  ];
}
