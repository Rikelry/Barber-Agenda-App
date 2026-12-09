import { afterEach, describe, expect, it, jest } from "@jest/globals";

type ModuloDatas = typeof import("@/infra/utils/dateUtils");

/**
 * O fuso é lido no carregamento do módulo, então cada teste recarrega o módulo
 * para nascer com o APP_UTC_OFFSET do cenário (padrão -03:00 quando ausente).
 */
const carregar = (offset?: string): ModuloDatas => {
  if (offset === undefined) delete process.env.APP_UTC_OFFSET;
  else process.env.APP_UTC_OFFSET = offset;
  jest.resetModules();
  return require("@/infra/utils/dateUtils") as ModuloDatas;
};

describe("dateUtils", () => {
  afterEach(() => {
    delete process.env.APP_UTC_OFFSET;
    jest.useRealTimers();
  });

  describe("somarMinutos", () => {
    it("soma minutos dentro da mesma hora", () => {
      const { somarMinutos } = carregar();
      expect(somarMinutos("09:30", 20)).toBe("09:50");
    });

    it("vira a hora quando passa dos 60 minutos", () => {
      const { somarMinutos } = carregar();
      expect(somarMinutos("09:45", 30)).toBe("10:15");
    });

    it("volta para a meia-noite ao passar das 24 horas", () => {
      const { somarMinutos } = carregar();
      expect(somarMinutos("23:30", 45)).toBe("00:15");
    });
  });

  describe("instanteDaAgenda", () => {
    it("monta o instante ISO com o fuso padrão do Brasil", () => {
      const { instanteDaAgenda } = carregar();
      expect(instanteDaAgenda("2026-12-03", "09:00")).toBe("2026-12-03T09:00:00-03:00");
    });

    it("ignora os segundos que vierem na hora", () => {
      const { instanteDaAgenda } = carregar();
      expect(instanteDaAgenda("2026-12-03", "09:00:00")).toBe("2026-12-03T09:00:00-03:00");
    });

    it("usa o deslocamento configurado quando ele é válido", () => {
      const { instanteDaAgenda } = carregar("+05:30");
      expect(instanteDaAgenda("2026-12-03", "09:00")).toBe("2026-12-03T09:00:00+05:30");
    });

    it("volta ao fuso do Brasil quando o deslocamento é inválido", () => {
      const { instanteDaAgenda } = carregar("horario-invalido");
      expect(instanteDaAgenda("2026-12-03", "09:00")).toBe("2026-12-03T09:00:00-03:00");
    });
  });

  describe("agoraNaAgenda", () => {
    it("converte um instante UTC para a data e os minutos da agenda", () => {
      const { agoraNaAgenda } = carregar();
      expect(agoraNaAgenda(new Date("2026-12-03T12:00:00Z"))).toEqual({ date: "2026-12-03", minutos: 540 });
    });

    it("usa o relógio atual quando não recebe uma data", () => {
      const { agoraNaAgenda } = carregar();
      const agora = agoraNaAgenda();
      expect(agora.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(agora.minutos).toBeGreaterThanOrEqual(0);
      expect(agora.minutos).toBeLessThan(1440);
    });

    it("respeita o deslocamento configurado", () => {
      const { agoraNaAgenda } = carregar("+05:30");
      // 00:00Z + 05:30 = 05:30 no relógio da barbearia.
      expect(agoraNaAgenda(new Date("2026-12-03T00:00:00Z"))).toEqual({ date: "2026-12-03", minutos: 330 });
    });
  });

  describe("dataNoPassado", () => {
    it("reconhece ontem, hoje e amanhã", () => {
      const { dataNoPassado } = carregar();
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-12-03T12:00:00Z"));
      expect(dataNoPassado("2026-12-02")).toBe(true);
      expect(dataNoPassado("2026-12-03")).toBe(false);
      expect(dataNoPassado("2026-12-04")).toBe(false);
    });
  });

  describe("diaDaSemana", () => {
    it("devolve o dia da semana da data (0 = domingo)", () => {
      const { diaDaSemana } = carregar();
      expect(diaDaSemana("2026-12-03")).toBe(4);
      expect(diaDaSemana("2026-12-06")).toBe(0);
    });
  });

  describe("hhmmParaMinutos", () => {
    it("converte a hora em minutos desde a meia-noite", () => {
      const { hhmmParaMinutos } = carregar();
      expect(hhmmParaMinutos("00:00")).toBe(0);
      expect(hhmmParaMinutos("09:30")).toBe(570);
      expect(hhmmParaMinutos("23:59")).toBe(1439);
    });
  });

  describe("minutosParaHHmm", () => {
    it("volta os minutos para o formato HH:mm", () => {
      const { minutosParaHHmm } = carregar();
      expect(minutosParaHHmm(0)).toBe("00:00");
      expect(minutosParaHHmm(570)).toBe("09:30");
      expect(minutosParaHHmm(1439)).toBe("23:59");
    });
  });
});
