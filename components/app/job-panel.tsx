"use client";

import { useState } from "react";
import { FileTextIcon, Loader2Icon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AerialDialog } from "./aerial-dialog";
import { lookupProperty, SAMPLE_PROPERTIES } from "@/lib/core/property-data";
import type { Inspection, PropertyRecord } from "@/lib/core/types";

const inputClass =
  "h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 read-only:bg-muted";

export function JobPanel({
  inspection,
  readOnly,
  onChange,
  onProperty,
  onSuggestMain,
  onAerial,
}: {
  inspection: Inspection;
  readOnly?: boolean;
  onChange: (patch: Partial<Pick<Inspection, "address" | "inspector">>) => void;
  onProperty: (p: PropertyRecord | undefined) => void;
  onSuggestMain: () => void;
  onAerial: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const p = inspection.property;
  const main = inspection.sections[0];

  async function lookup(address: string) {
    if (!address.trim()) return;
    setLoading(true);
    setNotFound(false);
    const rec = await lookupProperty(address);
    setLoading(false);
    if (!rec) setNotFound(true);
    onProperty(rec ?? undefined);
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-4">
      <div className="space-y-1.5">
        <label htmlFor="address" className="text-[13px] font-medium text-muted-foreground">
          Property address
        </label>
        <div className="flex gap-2">
          <input
            id="address"
            className={inputClass}
            value={inspection.address}
            readOnly={readOnly}
            placeholder="Street, city, state"
            autoComplete="off"
            onChange={(e) => {
              onChange({ address: e.target.value });
              setNotFound(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && lookup(inspection.address)}
          />
          {!readOnly && (
            <Button
              type="button"
              size="lg"
              className="h-12 shrink-0 px-4"
              disabled={loading || !inspection.address.trim()}
              onClick={() => lookup(inspection.address)}
            >
              {loading ? <Loader2Icon className="animate-spin" /> : <SearchIcon />}
              Look up
            </Button>
          )}
        </div>
        {!readOnly && !p && (
          <div className="pt-1">
            <p className="text-[12px] text-muted-foreground">Demo addresses (made up, with mock records):</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SAMPLE_PROPERTIES.map((s) => (
                <button
                  key={s.address}
                  type="button"
                  className="rounded-full border bg-background px-3 py-1.5 text-[12px] font-medium hover:bg-muted"
                  onClick={() => {
                    onChange({ address: s.address });
                    lookup(s.address);
                  }}
                >
                  {s.address.split(",")[0]}, {s.address.split(",").at(-1)?.trim()}
                </button>
              ))}
            </div>
          </div>
        )}
        {notFound && (
          <p className="text-[13px] text-warn-foreground">
            No record for that address in the demo data. Measure by hand, or try a demo address.
          </p>
        )}
      </div>

      {p && (
        <div className="rounded-xl border border-dashed border-suggest-border bg-suggest/60 p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-suggest-foreground">
            <FileTextIcon className="size-3.5" aria-hidden /> {p.source} (demo data)
          </p>
          <dl className="mt-2 grid grid-cols-4 gap-1 text-center">
            {[
              ["Sq ft", p.buildingSqFt.toLocaleString("en-US")],
              ["Stories", String(p.stories)],
              ["Roof", p.roofType[0].toUpperCase() + p.roofType.slice(1)],
              ["Built", String(p.yearBuilt)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-card/80 px-1 py-1.5">
                <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">{k}</dt>
                <dd className="text-sm font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {!readOnly && main && (
            <div className="mt-3 grid gap-2">
              <Button variant="outline" size="lg" className="h-11 w-full" onClick={onSuggestMain}>
                <FileTextIcon /> Suggest {main.name || "main section"} from records
              </Button>
              <AerialDialog property={p} sectionName={main.name} onApply={onAerial} />
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="inspector" className="text-[13px] font-medium text-muted-foreground">
          Inspector
        </label>
        <input
          id="inspector"
          className={inputClass}
          value={inspection.inspector}
          readOnly={readOnly}
          placeholder="Your name"
          autoComplete="name"
          onChange={(e) => onChange({ inspector: e.target.value })}
        />
      </div>
    </div>
  );
}
