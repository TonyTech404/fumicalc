import { sectionVolume, type Dimensions } from "./calc";
import { DIMENSIONS, type Dimension, type Inspection, type Section } from "./types";

export type IssueLevel = "error" | "warning";

export interface Issue {
  level: IssueLevel;
  /** The field the issue belongs to, or "section" for whole-section checks. */
  field: Dimension | "section";
  message: string;
}

/** Hard limits. Outside these the number is almost certainly a typo. */
export const LIMITS: Record<Dimension, { min: number; max: number }> = {
  eave: { min: 6, max: 60 },
  peak: { min: 6, max: 60 },
  length: { min: 5, max: 300 },
  width: { min: 5, max: 300 },
};

export const LABELS: Record<Dimension, string> = {
  eave: "Eave height",
  peak: "Peak height",
  length: "Length",
  width: "Width",
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Checks one section's numbers. Missing values are not issues here; see `blockers` for completeness. */
export function validateDimensions(d: Dimensions): Issue[] {
  const issues: Issue[] = [];
  const bad = new Set<Dimension>();

  for (const key of DIMENSIONS) {
    const v = d[key];
    if (v === null) continue;
    const { min, max } = LIMITS[key];
    if (!Number.isFinite(v) || v <= 0) {
      issues.push({ level: "error", field: key, message: `${LABELS[key]} must be greater than 0.` });
      bad.add(key);
    } else if (v < min || v > max) {
      issues.push({
        level: "error",
        field: key,
        message: `${LABELS[key]} must be between ${min} and ${max} ft.`,
      });
      bad.add(key);
    }
  }

  const { eave, peak, length, width } = d;
  const heightsOk = eave !== null && peak !== null && !bad.has("eave") && !bad.has("peak");

  if (heightsOk && peak < eave) {
    issues.push({ level: "error", field: "peak", message: "Peak can't be lower than the eave." });
  }

  // Soft warnings: legal numbers that are unusual enough to double-check.
  if (heightsOk && peak >= eave && peak > eave * 3) {
    issues.push({
      level: "warning",
      field: "peak",
      message: `Peak is ${fmt(peak / eave)}x the eave. Double-check?`,
    });
  }
  if (eave !== null && !bad.has("eave") && eave > 30) {
    issues.push({
      level: "warning",
      field: "eave",
      message: "Eave over 30 ft is unusual for a home. Double-check?",
    });
  }
  for (const key of ["length", "width"] as const) {
    const v = d[key];
    if (v !== null && !bad.has(key) && v > 150) {
      issues.push({
        level: "warning",
        field: key,
        message: `${LABELS[key]} over 150 ft is unusual for one section. Double-check?`,
      });
    }
  }
  if (length !== null && width !== null && !bad.has("length") && !bad.has("width")) {
    const ratio = Math.max(length, width) / Math.min(length, width);
    if (ratio > 8) {
      issues.push({
        level: "warning",
        field: "section",
        message: `This section is ${fmt(ratio)}x longer than it is wide. Check length and width.`,
      });
    }
  }

  return issues;
}

export function sectionDimensions(section: Section): Dimensions {
  return {
    eave: section.fields.eave.value,
    peak: section.fields.peak.value,
    length: section.fields.length.value,
    width: section.fields.width.value,
  };
}

export function validateSection(section: Section): Issue[] {
  return validateDimensions(sectionDimensions(section));
}

export interface Blocker {
  sectionId?: string;
  field?: Dimension;
  message: string;
}

/** Everything that stops an inspection from being finalized. Empty means it can be finalized. */
export function blockers(inspection: Inspection): Blocker[] {
  const out: Blocker[] = [];
  if (!inspection.address.trim()) out.push({ message: "Add the property address." });
  if (!inspection.inspector.trim()) out.push({ message: "Add the inspector's name." });
  if (inspection.sections.length === 0) out.push({ message: "Add at least one section." });

  for (const s of inspection.sections) {
    const name = s.name.trim() || "Unnamed section";
    for (const key of DIMENSIONS) {
      const f = s.fields[key];
      if (f.value === null) {
        out.push({ sectionId: s.id, field: key, message: `${name}: ${LABELS[key].toLowerCase()} is missing.` });
      } else if (f.source !== "measured" && !f.confirmedBy) {
        out.push({
          sectionId: s.id,
          field: key,
          message: `${name}: confirm or edit the suggested ${LABELS[key].toLowerCase()}.`,
        });
      }
    }
    for (const issue of validateSection(s)) {
      if (issue.level === "error") {
        out.push({
          sectionId: s.id,
          field: issue.field === "section" ? undefined : issue.field,
          message: `${name}: ${issue.message}`,
        });
      }
    }
    if (sectionVolume(sectionDimensions(s)).volume === 0) {
      out.push({ sectionId: s.id, message: `${name}: volume is zero.` });
    }
  }
  return out;
}
