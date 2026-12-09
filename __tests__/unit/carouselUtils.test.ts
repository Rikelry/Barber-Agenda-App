import { describe, expect, it } from "@jest/globals";

import {
  clampIndex,
  getClosestIndex,
  getItemWidth,
  getMultiBrowseSnapOffsets,
  getNextIndex,
  getPreviousIndex,
  getSidePadding,
  getSnapOffsets,
} from "@/view/components/carousel/carouselUtils";

describe("carouselUtils", () => {
  it("limita o índice dentro do intervalo válido", () => {
    expect(clampIndex(-2, 4)).toBe(0);
    expect(clampIndex(2, 4)).toBe(2);
    expect(clampIndex(9, 4)).toBe(3);
    expect(clampIndex(3, 0)).toBe(0);
  });

  it("avança e volta índices com e sem loop", () => {
    expect(getNextIndex(0, 4, false)).toBe(1);
    expect(getNextIndex(3, 4, false)).toBe(3);
    expect(getNextIndex(3, 4, true)).toBe(0);
    expect(getPreviousIndex(2, 4, false)).toBe(1);
    expect(getPreviousIndex(0, 4, false)).toBe(0);
    expect(getPreviousIndex(0, 4, true)).toBe(3);
  });

  it("zera o índice quando não há itens", () => {
    expect(getNextIndex(2, 0, true)).toBe(0);
    expect(getPreviousIndex(2, 0, true)).toBe(0);
  });

  it("calcula larguras, snap offsets e padding do layout multi-browse", () => {
    const containerWidth = 400;
    const gap = 12;
    expect(getItemWidth("multi-browse", containerWidth, 0)).toBeCloseTo(248);
    expect(getItemWidth("multi-browse", containerWidth, 1)).toBeCloseTo(112);

    const offsets = getMultiBrowseSnapOffsets(4, containerWidth, gap);
    expect(offsets).toHaveLength(4);
    expect(offsets[0]).toBeCloseTo(0);
    expect(offsets[1]).toBeCloseTo(124);
    expect(offsets[2]).toBeCloseTo(248);
    expect(offsets[3]).toBeCloseTo(372);
    expect(getClosestIndex(110, offsets)).toBe(1);
    expect(getClosestIndex(360, offsets)).toBe(3);
    expect(getSidePadding("multi-browse", containerWidth, [248, 112], 16)).toBe(16);
  });
});

describe("carouselUtils — layouts e snapping", () => {
  it("calcula a largura do item em cada layout", () => {
    expect(getItemWidth("uncontained", 400, 0)).toBeCloseTo(340);
    expect(getItemWidth("hero", 400, 0)).toBeCloseTo(360);
    expect(getItemWidth("full-screen", 400, 0)).toBe(400);
  });

  it("empilha os snap offsets somando a largura e o espaçamento", () => {
    expect(getSnapOffsets([100, 50, 30], 10)).toEqual([0, 110, 170]);
  });

  it("não gera snap offsets sem itens ou sem largura", () => {
    expect(getMultiBrowseSnapOffsets(0, 400, 12)).toEqual([]);
    expect(getMultiBrowseSnapOffsets(3, 0, 12)).toEqual([]);
  });

  it("assume o índice 0 quando não há snap offsets", () => {
    expect(getClosestIndex(120, [])).toBe(0);
  });

  it("calcula o padding lateral de cada layout", () => {
    expect(getSidePadding("uncontained", 400, [340], 0)).toBeCloseTo(30);
    expect(getSidePadding("hero", 400, [360], 0)).toBeCloseTo(20);
    expect(getSidePadding("full-screen", 400, [400], 0)).toBe(0);
    expect(getSidePadding("multi-browse", 0, [200], 16)).toBe(0);
    expect(getSidePadding("multi-browse", 400, [], 16)).toBe(0);
  });

  it("assume padding zero no multi-browse quando não informado", () => {
    expect(getSidePadding("multi-browse", 400, [248, 112])).toBe(0);
  });
});
