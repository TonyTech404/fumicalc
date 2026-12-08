import type { PropertyRecord } from "./types";

// Demo data only. These addresses are made up; a real build would call a
// property data API here and return the same shape.
export const SAMPLE_PROPERTIES: PropertyRecord[] = [
  {
    address: "1420 Sample Palm Dr, Gainesville, FL",
    buildingSqFt: 2140,
    stories: 1,
    roofType: "hip",
    yearBuilt: 1998,
    footprint: { length: 58, width: 37 },
    source: "Mock county records",
  },
  {
    address: "88 Example Oak Ln, Savannah, GA",
    buildingSqFt: 3280,
    stories: 2,
    roofType: "gable",
    yearBuilt: 2006,
    footprint: { length: 52, width: 31.5 },
    source: "Mock county records",
  },
  {
    address: "305 Test Magnolia Way, Mobile, AL",
    buildingSqFt: 1560,
    stories: 1,
    roofType: "gable",
    yearBuilt: 1974,
    footprint: { length: 48, width: 32.5 },
    source: "Mock county records",
  },
];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.,#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Matches on house number and street name, so "88 example oak" finds the Savannah record. */
export function findProperty(query: string): PropertyRecord | null {
  const q = normalize(query);
  if (q.length < 4) return null;
  return (
    SAMPLE_PROPERTIES.find((p) => {
      const full = normalize(p.address);
      const numberAndStreet = full.split(" ").slice(0, 3).join(" ");
      return full.startsWith(q) || q.startsWith(numberAndStreet);
    }) ?? null
  );
}

/** Simulates a network lookup so the loading state is visible. */
export async function lookupProperty(query: string, delayMs = 700): Promise<PropertyRecord | null> {
  await new Promise((r) => setTimeout(r, delayMs));
  return findProperty(query);
}
