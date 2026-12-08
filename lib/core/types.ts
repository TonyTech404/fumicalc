// Data model for a fumigation measurement. Plain JSON, so the same shape can be
// stored in the browser today and sent to a sync API or an AI agent later.

export const DIMENSIONS = ["eave", "peak", "length", "width"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/** Where a value came from. */
export type Source = "measured" | "property-data" | "ai-vision";

/** A machine suggestion, kept even after a person edits the value so suggestion accuracy can be measured. */
export interface Suggestion {
  value: number;
  source: Exclude<Source, "measured">;
  /** 0 to 1 */
  confidence: number;
  /** Plain-language reason, shown to the inspector. */
  basis: string;
}

export interface FieldValue {
  value: number | null;
  source: Source;
  /** Set when a suggestion was offered for this field. */
  suggestion?: Suggestion;
  /** Who accepted the value. A suggested value is not final until this is set. */
  confirmedBy?: string;
  confirmedAt?: string;
}

export interface Section {
  id: string;
  name: string;
  fields: Record<Dimension, FieldValue>;
}

export interface PropertyRecord {
  address: string;
  buildingSqFt: number;
  stories: number;
  roofType: "gable" | "hip" | "flat";
  yearBuilt: number;
  /** Footprint as the mock records give it (ft). */
  footprint: { length: number; width: number };
  source: string;
}

export interface Inspection {
  id: string;
  address: string;
  inspector: string;
  createdAt: string;
  updatedAt: string;
  status: "draft" | "finalized";
  finalizedAt?: string;
  property?: PropertyRecord;
  sections: Section[];
}
