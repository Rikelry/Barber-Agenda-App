import type { BarbershopSummary, IBarbershopDataSource } from "@/model/datasources/iBarbershopDataSource";
import type { BusinessHours } from "@/model/entities/businessHours";
import type {
  BarbershopHighlight,
  InspirationCategoryCard,
  InspirationGalleryItem,
  ServiceCategory,
} from "@/model/entities/highlight";
import type { PortfolioPhoto } from "@/model/entities/portfolioPhoto";
import type { Service } from "@/model/entities/service";
import type { IHomeUseCases } from "@/usecase/iHomeUseCases";

/** Minúsculas e sem acento, para comparar nomes de serviço. */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Palavras do nome do serviço que indicam cada categoria (comparadas sem acento). */
const PALAVRAS: Record<Exclude<ServiceCategory, "combo">, string[]> = {
  cabelo: [
    "corte",
    "cabelo",
    "fade",
    "degrade",
    "social",
    "tesoura",
    "maquina",
    "pigment",
    "luzes",
    "platinad",
    "progressiva",
    "texturiz",
  ],
  barba: ["barba", "barboterap", "bigode"],
  sobrancelha: ["sobrancelha"],
};

const temPalavra = (texto: string, palavras: string[]) => palavras.some((p) => texto.includes(p));

/** Categorias de um serviço. Combo: o nome diz "combo" ou junta cabelo e barba. */
export const categoriesOf = (service: Pick<Service, "name">): ServiceCategory[] => {
  const nome = normalizar(service.name);
  const cabelo = temPalavra(nome, PALAVRAS.cabelo);
  const barba = temPalavra(nome, PALAVRAS.barba);
  const categorias: ServiceCategory[] = [];
  if (cabelo) categorias.push("cabelo");
  if (barba) categorias.push("barba");
  if (nome.includes("combo") || (cabelo && barba)) categorias.push("combo");
  if (temPalavra(nome, PALAVRAS.sobrancelha)) categorias.push("sobrancelha");
  return categorias;
};

/** Aberta se a hora atual está entre a abertura e o fechamento de hoje ("HH:mm"). */
export const isOpenAt = (hours: BusinessHours[], now: Date): boolean | null => {
  if (hours.length === 0) return null;
  const hoje = hours.find((h) => h.dayOfWeek === now.getDay());
  if (!hoje) return false;
  const agora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return hoje.openTime <= agora && agora < hoje.closeTime;
};

export const SERVICE_CATEGORY_ORDER: ServiceCategory[] = ["cabelo", "barba", "combo", "sobrancelha"];

export const SERVICE_CATEGORY_INFO: Record<ServiceCategory, { label: string; description: string }> = {
  cabelo: { label: "Cabelo", description: "Cortes, degradês e estilos." },
  barba: { label: "Barba", description: "Barboterapia, alinhamento e navalha." },
  combo: { label: "Combo", description: "Corte e barba completos." },
  sobrancelha: { label: "Sobrancelha", description: "Design e acabamento na navalha." },
};

const categoriesOfPhoto = (photo: PortfolioPhoto): ServiceCategory[] => {
  if (photo.serviceName) {
    const fromService = categoriesOf({ name: photo.serviceName });
    if (fromService.length > 0) return fromService;
  }
  if (photo.caption) {
    return categoriesOf({ name: photo.caption });
  }
  return [];
};

export class HomeUseCases implements IHomeUseCases {
  private inFlightSummaries: Promise<BarbershopSummary[]> | null = null;

  constructor(private readonly dataSource: IBarbershopDataSource) {}

  private loadSummaries(): Promise<BarbershopSummary[]> {
    if (!this.inFlightSummaries) {
      this.inFlightSummaries = this.dataSource.listBarbershopSummaries().finally(() => {
        this.inFlightSummaries = null;
      });
    }
    return this.inFlightSummaries;
  }

  async getHighlights(now: Date = new Date()): Promise<BarbershopHighlight[]> {
    // Uma chamada só: as barbearias já vêm com serviços e horários.
    const resumos = await this.loadSummaries();
    const highlights = resumos.map(({ barbershop: b, services, hours }): BarbershopHighlight => {
      // Sem serviços ou horários a barbearia ainda aparece, só sem categoria ou status.
      const categorias = new Set(services.flatMap(categoriesOf));
      return {
        id: b.id,
        name: b.name,
        location: b.address,
        rating: null,
        reviewCount: null,
        distanceKm: null,
        imageUrl: b.avatarUrl,
        categories: SERVICE_CATEGORY_ORDER.filter((c) => categorias.has(c)),
        isOpen: isOpenAt(hours, now),
      };
    });
    return highlights.sort(
      (a, b) =>
        Number(b.isOpen === true) - Number(a.isOpen === true) ||
        (b.rating ?? 0) - (a.rating ?? 0) ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
  }

  filterHighlights(
    highlights: BarbershopHighlight[],
    category: ServiceCategory | null,
    search: string = "",
  ): BarbershopHighlight[] {
    const termo = normalizar(search).replace(/\s+/g, " ").trim();
    return highlights.filter(
      (h) =>
        (!category || h.categories.includes(category)) &&
        (termo === "" || normalizar(h.name).includes(termo) || normalizar(h.location).includes(termo)),
    );
  }

  async getServiceInspirationImages(): Promise<InspirationGalleryItem[]> {
    const resumos = await this.loadSummaries();
    const itens: InspirationGalleryItem[] = [];
    for (const { barbershop, services } of resumos) {
      for (const servico of services) {
        if (!servico.imageUrl) continue;
        const categorias = categoriesOf(servico);
        if (categorias.length === 0) continue;
        itens.push({
          id: `service:${servico.id}`,
          imageUrl: servico.imageUrl,
          caption: servico.name,
          serviceName: servico.name,
          professionalName: barbershop.name,
          barbershopId: barbershop.id,
          professionalId: null,
          categories: categorias,
          source: "service",
        });
      }
    }
    return itens;
  }

  buildInspirationGallery(
    portfolioPhotos: PortfolioPhoto[],
    serviceImages: InspirationGalleryItem[],
    category: ServiceCategory | null = null,
  ): InspirationGalleryItem[] {
    const vistas = new Set<string>();
    const galeria: InspirationGalleryItem[] = [];

    for (const foto of portfolioPhotos) {
      if (!foto.imageUrl || vistas.has(foto.imageUrl)) continue;
      vistas.add(foto.imageUrl);
      galeria.push({
        id: foto.id,
        imageUrl: foto.imageUrl,
        caption: foto.caption ?? foto.serviceName,
        serviceName: foto.serviceName,
        professionalName: foto.professionalName || null,
        barbershopId: foto.barbershopId,
        professionalId: foto.professionalId,
        categories: categoriesOfPhoto(foto),
        source: "portfolio",
      });
    }

    for (const item of serviceImages) {
      if (!item.imageUrl || vistas.has(item.imageUrl)) continue;
      vistas.add(item.imageUrl);
      galeria.push(item);
    }

    return category ? galeria.filter((item) => item.categories.includes(category)) : galeria;
  }

  buildInspirationCategories(gallery: InspirationGalleryItem[]): InspirationCategoryCard[] {
    return SERVICE_CATEGORY_ORDER.map((category) => {
      const fotos = gallery.filter((item) => item.categories.includes(category));
      const info = SERVICE_CATEGORY_INFO[category];
      return {
        category,
        label: info.label,
        description: info.description,
        coverImageUrl: fotos[0]?.imageUrl ?? null,
        photoCount: fotos.length,
      };
    });
  }
}
