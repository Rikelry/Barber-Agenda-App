import { afterEach, describe, expect, it, jest } from "@jest/globals";

import {
  formatDayLabel,
  formatDayLabelInline,
  formatDuration,
  formatPrice,
  formatTime,
} from "@/view/components/format";

// 16 Nov 2026 é uma segunda-feira (usado como "agora" fixo nos rótulos de dia).
const AGORA = new Date(2026, 10, 16, 10, 0);

describe("format (preços e duração)", () => {
  it("formata o preço em reais", () => {
    expect(formatPrice(80)).toContain("R$");
    expect(formatPrice(80)).toContain("80,00");
  });

  it("formata a duração em minutos, horas ou horas e minutos", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(75)).toBe("1h 15min");
  });
});

describe("formatDayLabel", () => {
  it("chama o dia de hoje, amanhã ou ontem", () => {
    expect(formatDayLabel(new Date(2026, 10, 16), AGORA)).toBe("Hoje, 16 Nov");
    expect(formatDayLabel(new Date(2026, 10, 17), AGORA)).toBe("Amanhã, 17 Nov");
    expect(formatDayLabel(new Date(2026, 10, 15), AGORA)).toBe("Ontem, 15 Nov");
  });

  it("usa o dia da semana abreviado nas outras datas", () => {
    expect(formatDayLabel(new Date(2026, 10, 23), AGORA)).toBe("Seg, 23 Nov");
    expect(formatDayLabel(new Date(2026, 10, 22), AGORA)).toBe("Dom, 22 Nov");
  });

  it("usa o relógio atual quando não recebe a data de referência", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 16, 23, 0));
    expect(formatDayLabel(new Date(2026, 10, 16, 8, 0))).toBe("Hoje, 16 Nov");
  });
});

describe("formatTime", () => {
  it("mostra a hora com dois dígitos", () => {
    expect(formatTime(new Date(2026, 10, 16, 15, 0))).toBe("15:00");
    expect(formatTime(new Date(2026, 10, 16, 9, 5))).toBe("09:05");
  });
});

describe("formatDayLabelInline", () => {
  it("deixa o rótulo em minúscula para o meio da frase", () => {
    expect(formatDayLabelInline(new Date(2026, 10, 16), AGORA)).toBe("hoje, 16 Nov");
    expect(formatDayLabelInline(new Date(2026, 10, 17), AGORA)).toBe("amanhã, 17 Nov");
  });

  it("usa o relógio atual quando não recebe a data de referência", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 16, 12, 0));
    expect(formatDayLabelInline(new Date(2026, 10, 22))).toBe("dom, 22 Nov");
  });

  afterEach(() => {
    jest.useRealTimers();
  });
});
