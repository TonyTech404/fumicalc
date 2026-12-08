// Pure operations on an inspection. Each returns a new object; the UI only
// stores what these return.

import { roundCuFt, sectionVolume } from "./calc";
import { sectionDimensions } from "./validate";
import { DIMENSIONS, type Dimension, type FieldValue, type Inspection, type Section, type Source, type Suggestion } from "./types";

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const emptyField = (): FieldValue => ({ value: null, source: "measured" });

export function newSection(name: string): Section {
  return {
    id: newId(),
    name,
    fields: { eave: emptyField(), peak: emptyField(), length: emptyField(), width: emptyField() },
  };
}

export function newInspection(inspector = "", now = new Date()): Inspection {
  const t = now.toISOString();
  return {
    id: newId(),
    address: "",
    inspector,
    createdAt: t,
    updatedAt: t,
    status: "draft",
    sections: [newSection("Main house")],
  };
}

export function touch(i: Inspection, now = new Date()): Inspection {
  return { ...i, updatedAt: now.toISOString() };
}

export function updateSection(i: Inspection, id: string, fn: (s: Section) => Section): Inspection {
  return { ...i, sections: i.sections.map((s) => (s.id === id ? fn(s) : s)) };
}

/** The inspector typed a value: it becomes a measured value. Any earlier suggestion is kept for the audit trail. */
export function setMeasured(s: Section, key: Dimension, value: number | null, inspector: string, now = new Date()): Section {
  const prev = s.fields[key];
  const field: FieldValue = {
    value,
    source: "measured",
    suggestion: prev.suggestion,
    confirmedBy: value === null ? undefined : inspector || undefined,
    confirmedAt: value === null ? undefined : now.toISOString(),
  };
  return { ...s, fields: { ...s.fields, [key]: field } };
}

/** Puts a suggestion into a field. It stays unconfirmed until a person accepts it. */
export function applySuggestion(s: Section, key: Dimension, sug: Suggestion): Section {
  const field: FieldValue = { value: sug.value, source: sug.source, suggestion: sug };
  return { ...s, fields: { ...s.fields, [key]: field } };
}

export function applySuggestions(s: Section, sugs: Partial<Record<Dimension, Suggestion>>): Section {
  return DIMENSIONS.reduce((acc, key) => (sugs[key] ? applySuggestion(acc, key, sugs[key]!) : acc), s);
}

export function confirmField(s: Section, key: Dimension, inspector: string, now = new Date()): Section {
  const f = s.fields[key];
  return {
    ...s,
    fields: { ...s.fields, [key]: { ...f, confirmedBy: inspector || "Inspector", confirmedAt: now.toISOString() } },
  };
}

export function isUnconfirmedSuggestion(f: FieldValue): boolean {
  return f.source !== "measured" && f.value !== null && !f.confirmedBy;
}

export function duplicateSection(i: Inspection, id: string): Inspection {
  const idx = i.sections.findIndex((s) => s.id === id);
  if (idx < 0) return i;
  const src = i.sections[idx];
  const copy: Section = { ...structuredClone(src), id: newId(), name: `${src.name} (copy)` };
  const sections = [...i.sections];
  sections.splice(idx + 1, 0, copy);
  return { ...i, sections };
}

export function removeSection(i: Inspection, id: string): Inspection {
  return { ...i, sections: i.sections.filter((s) => s.id !== id) };
}

export function inspectionTotal(i: Inspection): number {
  return i.sections.reduce((sum, s) => sum + (sectionVolume(sectionDimensions(s)).volume ?? 0), 0);
}

export const SOURCE_LABEL: Record<Source, string> = {
  measured: "Measured",
  "property-data": "Property records",
  "ai-vision": "Aerial AI (simulated)",
};

/** Counts of values by source, for the summary. */
export function sourceCounts(i: Inspection): Record<Source, number> {
  const counts: Record<Source, number> = { measured: 0, "property-data": 0, "ai-vision": 0 };
  for (const s of i.sections) for (const k of DIMENSIONS) if (s.fields[k].value !== null) counts[s.fields[k].source]++;
  return counts;
}

/** How far confirmed values ended up from what was suggested. This is the number to track as the AI gets better. */
export function suggestionAccuracy(i: Inspection): { suggested: number; acceptedAsIs: number; edited: number } {
  let suggested = 0;
  let acceptedAsIs = 0;
  let edited = 0;
  for (const s of i.sections)
    for (const k of DIMENSIONS) {
      const f = s.fields[k];
      if (!f.suggestion) continue;
      suggested++;
      if (f.source !== "measured" && f.confirmedBy) acceptedAsIs++;
      else if (f.source === "measured" && f.value !== null) edited++;
    }
  return { suggested, acceptedAsIs, edited };
}

const ft = (n: number | null) => (n === null ? "-" : `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0$/, "")}`);
const tag = (f: FieldValue) => (f.source === "measured" ? "" : f.source === "property-data" ? "*" : "**");

/** Plain-text summary for pasting into an email or the office system. */
export function summaryText(i: Inspection): string {
  const lines: string[] = [];
  lines.push("FUMIGATION MEASUREMENT");
  lines.push(`Property: ${i.address || "-"}`);
  lines.push(`Measured by: ${i.inspector || "-"}`);
  lines.push(`Started: ${new Date(i.createdAt).toLocaleString("en-US")}`);
  if (i.finalizedAt) lines.push(`Finalized: ${new Date(i.finalizedAt).toLocaleString("en-US")}`);
  lines.push("");
  i.sections.forEach((s, n) => {
    const r = sectionVolume(sectionDimensions(s));
    const f = s.fields;
    lines.push(`${n + 1}. ${s.name}`);
    lines.push(
      `   Eave ${ft(f.eave.value)}${tag(f.eave)} ft, peak ${ft(f.peak.value)}${tag(f.peak)} ft, ` +
        `length ${ft(f.length.value)}${tag(f.length)} ft, width ${ft(f.width.value)}${tag(f.width)} ft`,
    );
    lines.push(
      `   Avg height ${ft(r.averageHeight)} ft, volume ${r.volume === null ? "-" : roundCuFt(r.volume).toLocaleString("en-US")} cu ft`,
    );
  });
  lines.push("");
  lines.push(`TOTAL: ${roundCuFt(inspectionTotal(i)).toLocaleString("en-US")} cu ft`);
  const c = sourceCounts(i);
  if (c["property-data"] || c["ai-vision"]) {
    lines.push("");
    if (c["property-data"]) lines.push("* from property records, confirmed by the inspector");
    if (c["ai-vision"]) lines.push("** from aerial photo AI (simulated), confirmed by the inspector");
  }
  return lines.join("\n");
}
