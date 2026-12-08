import type { Dimension } from "./types";

export type Dimensions = Record<Dimension, number | null>;

export interface SectionResult {
  /** (eave + peak) / 2, in ft. Null until both heights are entered. */
  averageHeight: number | null;
  /** averageHeight x length x width, in cubic ft. Null until all four values are entered. */
  volume: number | null;
}

const isNum = (n: number | null): n is number => typeof n === "number" && Number.isFinite(n);

export function averageHeight(eave: number, peak: number): number {
  return (eave + peak) / 2;
}

export function sectionVolume(d: Dimensions): SectionResult {
  const avg = isNum(d.eave) && isNum(d.peak) ? averageHeight(d.eave, d.peak) : null;
  const volume = avg !== null && isNum(d.length) && isNum(d.width) ? avg * d.length * d.width : null;
  return { averageHeight: avg, volume };
}

/** Sum of every complete section. Incomplete sections add nothing. */
export function totalVolume(sections: Dimensions[]): number {
  return sections.reduce((sum, d) => sum + (sectionVolume(d).volume ?? 0), 0);
}

/** Cubic feet are reported as whole numbers; heights to two decimals. */
export function roundCuFt(n: number): number {
  return Math.round(n);
}
