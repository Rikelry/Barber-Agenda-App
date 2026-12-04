import { describe, expect, it } from "@jest/globals";

import {
  clampIndex,
  getClosestIndex,
  getItemWidth,
  getMultiBrowseSnapOffsets,
  getNextIndex,
  getPreviousIndex,
  getSidePadding,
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
