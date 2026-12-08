import { describe, expect, it } from "vitest";
import { averageHeight, sectionVolume, totalVolume } from "./calc";
import {
  applySuggestions,
  confirmField,
  duplicateSection,
  inspectionTotal,
  newInspection,
  newSection,
  removeSection,
  setMeasured,
  suggestionAccuracy,
  summaryText,
} from "./inspection";
import { findProperty, SAMPLE_PROPERTIES } from "./property-data";
import { simulateAerialFootprint, suggestFromProperty } from "./suggest";
import type { Dimension, Inspection, Section } from "./types";
import { blockers, validateDimensions } from "./validate";

const dims = (eave: number | null, peak: number | null, length: number | null, width: number | null) => ({
  eave,
  peak,
  length,
  width,
});

function measured(name: string, d: Record<Dimension, number>): Section {
  let s = newSection(name);
  for (const k of Object.keys(d) as Dimension[]) s = setMeasured(s, k, d[k], "J. Rivera");
  return s;
}

function readyInspection(): Inspection {
  return {
    ...newInspection("J. Rivera"),
    address: "1420 Sample Palm Dr, Gainesville, FL",
    sections: [
      measured("Main house", { eave: 10, peak: 18, length: 60, width: 40 }),
      measured("Garage", { eave: 9, peak: 13, length: 24, width: 22 }),
    ],
  };
}

describe("calculation", () => {
  it("averages eave and peak", () => {
    expect(averageHeight(10, 18)).toBe(14);
    expect(averageHeight(9.5, 16)).toBe(12.75);
  });

  it("computes section volume as average height x length x width", () => {
    expect(sectionVolume(dims(10, 18, 60, 40))).toEqual({ averageHeight: 14, volume: 33600 });
  });

  it("returns null volume until every value is in", () => {
    expect(sectionVolume(dims(10, 18, 60, null))).toEqual({ averageHeight: 14, volume: null });
    expect(sectionVolume(dims(10, null, 60, 40))).toEqual({ averageHeight: null, volume: null });
  });

  it("totals complete sections and skips incomplete ones", () => {
    expect(totalVolume([dims(10, 18, 60, 40), dims(9, 13, 24, 22), dims(9, null, 10, 10)])).toBe(33600 + 5808);
  });

  it("totals an inspection", () => {
    expect(inspectionTotal(readyInspection())).toBe(39408);
  });
});

describe("validation", () => {
  const errors = (d: ReturnType<typeof dims>) => validateDimensions(d).filter((i) => i.level === "error");
  const warnings = (d: ReturnType<typeof dims>) => validateDimensions(d).filter((i) => i.level === "warning");

  it("accepts a normal section", () => {
    expect(validateDimensions(dims(10, 18, 60, 40))).toEqual([]);
  });

  it("does not flag missing values (completeness is a finalize check)", () => {
    expect(validateDimensions(dims(null, null, null, null))).toEqual([]);
  });

  it("rejects peak lower than eave", () => {
    expect(errors(dims(12, 10, 40, 30))).toEqual([
      { level: "error", field: "peak", message: "Peak can't be lower than the eave." },
    ]);
  });

  it("allows peak equal to eave (flat roof)", () => {
    expect(errors(dims(10, 10, 40, 30))).toEqual([]);
  });

  it("rejects zero and negative values", () => {
    expect(errors(dims(0, 18, -5, 40)).map((i) => i.field)).toEqual(["eave", "length"]);
  });

  it("enforces sane ranges", () => {
    expect(errors(dims(5.9, 18, 60, 40))[0].field).toBe("eave");
    expect(errors(dims(10, 61, 60, 40))[0].field).toBe("peak");
    expect(errors(dims(10, 18, 4, 40))[0].field).toBe("length");
    expect(errors(dims(10, 18, 60, 301))[0].field).toBe("width");
    expect(errors(dims(6, 60, 5, 300))).toEqual([]);
  });

  it("does not compare heights when one is already out of range", () => {
    expect(errors(dims(70, 20, 60, 40)).map((i) => i.field)).toEqual(["eave"]);
  });

  it("warns when the peak is more than 3x the eave", () => {
    const w = warnings(dims(8, 26, 40, 30));
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ field: "peak", message: "Peak is 3.3x the eave. Double-check?" });
    expect(warnings(dims(8, 24, 40, 30))).toEqual([]);
  });

  it("warns on very tall eaves, very long sides and very narrow sections", () => {
    expect(warnings(dims(32, 40, 40, 30))[0].field).toBe("eave");
    expect(warnings(dims(10, 18, 160, 40)).map((i) => i.field)).toEqual(["length"]);
    expect(warnings(dims(10, 18, 90, 10)).map((i) => i.field)).toEqual(["section"]);
  });
});

describe("finalize blockers", () => {
  it("is empty for a complete, valid, measured inspection", () => {
    expect(blockers(readyInspection())).toEqual([]);
  });

  it("requires address, inspector and at least one section", () => {
    const i = { ...newInspection(""), sections: [] };
    expect(blockers(i).map((b) => b.message)).toEqual([
      "Add the property address.",
      "Add the inspector's name.",
      "Add at least one section.",
    ]);
  });

  it("blocks on missing values and on errors", () => {
    const i = readyInspection();
    i.sections[0] = setMeasured(i.sections[0], "width", null, "J. Rivera");
    i.sections[1] = setMeasured(i.sections[1], "peak", 5, "J. Rivera");
    const messages = blockers(i).map((b) => b.message);
    expect(messages).toContain("Main house: width is missing.");
    expect(messages).toContain("Garage: Peak height must be between 6 and 60 ft.");
  });

  it("does not block on warnings", () => {
    const i = readyInspection();
    i.sections[0] = setMeasured(i.sections[0], "eave", 32, "J. Rivera");
    i.sections[0] = setMeasured(i.sections[0], "peak", 40, "J. Rivera");
    expect(blockers(i)).toEqual([]);
  });

  it("blocks until every suggested value is confirmed", () => {
    const i = readyInspection();
    i.sections[0] = applySuggestions(i.sections[0], suggestFromProperty(SAMPLE_PROPERTIES[0]));
    expect(blockers(i)).toHaveLength(4);
    for (const k of ["eave", "peak", "length"] as const) i.sections[0] = confirmField(i.sections[0], k, "J. Rivera");
    expect(blockers(i).map((b) => b.field)).toEqual(["width"]);
    i.sections[0] = setMeasured(i.sections[0], "width", 36, "J. Rivera");
    expect(blockers(i)).toEqual([]);
  });
});

describe("suggestions and audit trail", () => {
  it("suggests main-section measurements from property records", () => {
    const s = suggestFromProperty(SAMPLE_PROPERTIES[1]); // 2 stories, gable, 52 x 31.5
    expect(s.eave.value).toBe(19);
    expect(s.peak.value).toBe(27); // 19 + (31.5 / 2) x 0.5 = 26.875, rounded to the half foot
    expect(s.length.value).toBe(52);
    expect(s.width.value).toBe(31.5);
    for (const k of ["eave", "peak", "length", "width"] as const) {
      expect(s[k].source).toBe("property-data");
      expect(s[k].confidence).toBeGreaterThan(0);
      expect(s[k].confidence).toBeLessThanOrEqual(1);
    }
  });

  it("every suggestion passes validation for every sample property", () => {
    for (const p of SAMPLE_PROPERTIES) {
      const s = suggestFromProperty(p);
      expect(validateDimensions(dims(s.eave.value, s.peak.value, s.length.value, s.width.value))).toEqual([]);
    }
  });

  it("labels the simulated aerial footprint as AI vision", () => {
    const a = simulateAerialFootprint(SAMPLE_PROPERTIES[0]);
    expect(a.length.source).toBe("ai-vision");
    expect(a.length.basis).toMatch(/Simulated/);
  });

  it("keeps the original suggestion when the inspector edits the value", () => {
    let s = applySuggestions(newSection("Main house"), suggestFromProperty(SAMPLE_PROPERTIES[0]));
    s = setMeasured(s, "length", 60, "J. Rivera");
    expect(s.fields.length).toMatchObject({ value: 60, source: "measured", confirmedBy: "J. Rivera" });
    expect(s.fields.length.suggestion?.value).toBe(58);
  });

  it("counts accepted vs edited suggestions", () => {
    const i = readyInspection();
    let s = applySuggestions(i.sections[0], suggestFromProperty(SAMPLE_PROPERTIES[0]));
    s = confirmField(s, "eave", "J. Rivera");
    s = confirmField(s, "peak", "J. Rivera");
    s = setMeasured(s, "length", 60, "J. Rivera");
    i.sections[0] = s;
    expect(suggestionAccuracy(i)).toEqual({ suggested: 4, acceptedAsIs: 2, edited: 1 });
  });
});

describe("sections", () => {
  it("duplicates a section right after the original with a new id", () => {
    const i = readyInspection();
    const d = duplicateSection(i, i.sections[0].id);
    expect(d.sections.map((s) => s.name)).toEqual(["Main house", "Main house (copy)", "Garage"]);
    expect(d.sections[1].id).not.toBe(i.sections[0].id);
    expect(inspectionTotal(d)).toBe(33600 * 2 + 5808);
  });

  it("removes a section", () => {
    const i = readyInspection();
    expect(removeSection(i, i.sections[1].id).sections.map((s) => s.name)).toEqual(["Main house"]);
  });
});

describe("property lookup", () => {
  it("finds a sample by number and street, ignoring case and punctuation", () => {
    expect(findProperty("88 example oak")?.address).toBe("88 Example Oak Ln, Savannah, GA");
    expect(findProperty("88 Example Oak Lane, Savannah")?.address).toBe("88 Example Oak Ln, Savannah, GA");
  });

  it("returns null for unknown addresses", () => {
    expect(findProperty("12 Nowhere St")).toBeNull();
    expect(findProperty("88")).toBeNull();
  });
});

describe("summary text", () => {
  it("lists sections, the total and who measured", () => {
    const text = summaryText(readyInspection());
    expect(text).toContain("Property: 1420 Sample Palm Dr, Gainesville, FL");
    expect(text).toContain("Measured by: J. Rivera");
    expect(text).toContain("1. Main house");
    expect(text).toContain("volume 33,600 cu ft");
    expect(text).toContain("TOTAL: 39,408 cu ft");
  });

  it("marks values that came from suggestions", () => {
    const i = readyInspection();
    i.sections[0] = applySuggestions(i.sections[0], suggestFromProperty(SAMPLE_PROPERTIES[0]));
    expect(summaryText(i)).toContain("* from property records");
  });
});
