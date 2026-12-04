import type {
  BarbershopHighlight,
  InspirationCategoryCard,
  InspirationGalleryItem,
  ServiceCategory,
} from "@/model/entities/highlight";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";

export interface IHomeUseCases {
  /** Todas as barbearias com categorias e "aberta agora": abertas primeiro, depois nota e nome. */
  getHighlights(now?: Date): Promise<BarbershopHighlight[]>;
  /**
   * As barbearias da categoria escolhida (todas quando a categoria é null) que batem com a
   * pesquisa por nome ou endereço (ignora maiúsculas e acentos). O Início é a lista completa.
   */
  filterHighlights(
    highlights: BarbershopHighlight[],
    category: ServiceCategory | null,
    search?: string,
  ): BarbershopHighlight[];
  /** Imagens cadastradas nos serviços das barbearias, classificadas por categoria. */
  getServiceInspirationImages(): Promise<InspirationGalleryItem[]>;
  /**
   * Junta fotos do portfólio com imagens dos serviços (sem duplicar a mesma URL) e filtra
   * opcionalmente por categoria de serviço.
   */
  buildInspirationGallery(
    portfolioPhotos: PortfolioPhoto[],
    serviceImages: InspirationGalleryItem[],
    category?: ServiceCategory | null,
  ): InspirationGalleryItem[];
  /** Monta os cards de categoria de serviço do carrossel de Inspirações a partir da galeria. */
  buildInspirationCategories(gallery: InspirationGalleryItem[]): InspirationCategoryCard[];
}
