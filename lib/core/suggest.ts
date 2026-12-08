import type { Dimension, PropertyRecord, Suggestion } from "./types";

/** Round to the nearest half foot, the precision an inspector would write down. */
export const toHalfFoot = (n: number) => Math.round(n * 2) / 2;

/** Typical eave height per story, including the slab and wall plate. */
const FT_PER_STORY = 9.5;
/** Roof rise per foot of run (6/12 pitch is the common default). */
const ASSUMED_PITCH = 6 / 12;

/**
 * Starting measurements for the main section from property records.
 * These are estimates: each carries its basis and a confidence, and none counts
 * until an inspector confirms or replaces it.
 */
export function suggestFromProperty(p: PropertyRecord): Record<Dimension, Suggestion> {
  const { length, width } = p.footprint;
  const eave = toHalfFoot(p.stories * FT_PER_STORY);
  const rise = p.roofType === "flat" ? 1 : (Math.min(length, width) / 2) * ASSUMED_PITCH;
  const peak = toHalfFoot(eave + rise);
  const src = "property-data" as const;
  const roof = p.roofType === "flat" ? "flat roof" : `${p.roofType} roof, 6/12 pitch assumed`;

  return {
    length: {
      value: toHalfFoot(length),
      source: src,
      confidence: 0.75,
      basis: `Footprint from ${p.source.toLowerCase()} (${p.buildingSqFt.toLocaleString("en-US")} sq ft, ${p.stories} ${p.stories === 1 ? "story" : "stories"}).`,
    },
    width: {
      value: toHalfFoot(width),
      source: src,
      confidence: 0.75,
      basis: `Footprint from ${p.source.toLowerCase()}.`,
    },
    eave: {
      value: eave,
      source: src,
      confidence: 0.6,
      basis: `${p.stories} ${p.stories === 1 ? "story" : "stories"} x ${FT_PER_STORY} ft typical wall height.`,
    },
    peak: {
      value: peak,
      source: src,
      confidence: p.roofType === "flat" ? 0.6 : 0.5,
      basis: `Eave plus roof rise (${roof}).`,
    },
  };
}

/**
 * Simulated aerial footprint detection. No model runs: it returns the recorded
 * footprint with a small, fixed offset, the way a vision model's estimate would
 * differ from county records. It exists to show the confirm flow.
 */
export function simulateAerialFootprint(p: PropertyRecord): Pick<Record<Dimension, Suggestion>, "length" | "width"> {
  const basis = "Simulated vision model: roof outline traced on an aerial photo.";
  return {
    length: { value: toHalfFoot(p.footprint.length * 1.03), source: "ai-vision", confidence: 0.82, basis },
    width: { value: toHalfFoot(p.footprint.width * 0.98), source: "ai-vision", confidence: 0.8, basis },
  };
}
