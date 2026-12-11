import type { IBarbershopDataSource } from "@/model/datasources/iBarbershopDataSource";
import type { Barbershop } from "@/model/entities/barbershop";
import { REPORT_DESCRIPTION_MAX_LENGTH, type Guideline } from "@/model/entities/moderation";
import { ValidationError } from "@/model/errors";
import type { IAuthSessionService } from "@/model/services/iAuthSessionService";
import type {
  BarberProfile,
  BarberSummary,
  BarbershopDetail,
  IBarbershopUseCases,
} from "@/usecase/iBarbershopUseCases";

/** Ignora maiúsculas, acentos e espaços repetidos. */
export const normalizeSearch = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const matches = (search: string | undefined, ...fields: (string | null)[]): boolean => {
  const term = normalizeSearch(search ?? "");
  return term === "" || fields.some((f) => f !== null && normalizeSearch(f).includes(term));
};

const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR");

export class BarbershopUseCases implements IBarbershopUseCases {
  constructor(
    private readonly dataSource: IBarbershopDataSource,
    private readonly session: IAuthSessionService,
  ) {}

  async listBarbershops(search?: string): Promise<Barbershop[]> {
    const barbershops = await this.dataSource.listBarbershops();
    return barbershops
      .filter((b) => matches(search, b.name, b.address))
      .sort((a, b) => byName(a.name, b.name));
  }

  async getBarbershopDetail(barbershopId: string, now: Date = new Date()): Promise<BarbershopDetail> {
    const [barbershop, services, professionals, hours] = await Promise.all([
      this.dataSource.getBarbershop(barbershopId),
      this.dataSource.listServices(barbershopId),
      this.dataSource.listProfessionals(barbershopId),
      // Sem horários cadastrados a tela ainda mostra a barbearia.
      this.dataSource.listBusinessHours(barbershopId).catch(() => []),
    ]);
    const hoje = hours.find((h) => h.dayOfWeek === now.getDay()) ?? null;
    const agora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return {
      barbershop,
      hoursToday: hoje,
      openNow: hoje !== null && hoje.openTime <= agora && agora < hoje.closeTime,
      services: [...services].sort((a, b) => a.price - b.price),
      professionals: [...professionals].sort((a, b) => byName(a.name, b.name)),
    };
  }

  async listBarbers(search?: string): Promise<BarberSummary[]> {
    const barbershops = await this.dataSource.listBarbershops();
    const lists = await Promise.all(
      barbershops.map(async (barbershop) =>
        (await this.dataSource.listProfessionals(barbershop.id)).map((professional) => ({
          professional,
          barbershop,
        })),
      ),
    );
    return lists
      .flat()
      .filter(({ professional, barbershop }) =>
        matches(search, professional.name, professional.specialty, barbershop.name),
      )
      .sort((a, b) => byName(a.professional.name, b.professional.name));
  }

  async getBarberProfile(barbershopId: string, professionalId: string): Promise<BarberProfile> {
    const [professional, barbershop, services] = await Promise.all([
      this.dataSource.getProfessional(barbershopId, professionalId),
      this.dataSource.getBarbershop(barbershopId),
      this.dataSource.listServices(barbershopId),
    ]);
    return { professional, barbershop, services: [...services].sort((a, b) => a.price - b.price) };
  }

  canReport(barbershop: Barbershop): boolean {
    const sessao = this.session.getSession();
    if (!sessao || sessao.roles.includes("admin")) return false;
    return barbershop.ownerId !== sessao.user.id;
  }

  async reportBarbershop(barbershopId: string, guideline: Guideline | null, description: string): Promise<void> {
    if (!guideline) throw new ValidationError<"guideline">({ guideline: "Escolha o motivo da denúncia." });
    // O relato só existe no "Outro"; nos demais motivos o campo nem aparece.
    const relato = guideline === "outro" ? description.trim() : "";
    if (guideline === "outro" && !relato) {
      throw new ValidationError<"description">({ description: "Conte o que aconteceu." });
    }
    if (relato.length > REPORT_DESCRIPTION_MAX_LENGTH) {
      throw new ValidationError<"description">({
        description: `Use no máximo ${REPORT_DESCRIPTION_MAX_LENGTH} caracteres.`,
      });
    }
    await this.dataSource.reportBarbershop(barbershopId, guideline, relato || null);
  }
}
