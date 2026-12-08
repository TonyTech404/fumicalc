"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ClipboardCheckIcon, LockIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { JobPanel } from "./job-panel";
import { SectionCard } from "./section-card";
import { OnlineBadge } from "./online-badge";
import { getInspection, saveInspection, useInspections } from "@/lib/store";
import {
  applySuggestions,
  confirmField,
  duplicateSection,
  inspectionTotal,
  newSection,
  removeSection,
  setMeasured,
  touch,
  updateSection,
} from "@/lib/core/inspection";
import { simulateAerialFootprint, suggestFromProperty } from "@/lib/core/suggest";
import { blockers } from "@/lib/core/validate";
import { DIMENSIONS, type Inspection } from "@/lib/core/types";
import { cuFt } from "@/lib/format";

const QUICK_NAMES = ["Garage", "Back addition", "Lanai", "Upper floor"];

export function InspectionEditor() {
  const id = useSearchParams().get("id");
  const all = useInspections();
  const router = useRouter();
  const inspection = all?.find((i) => i.id === id);

  if (all === null) return <div className="flex-1" />;
  if (!inspection)
    return (
      <main className="mx-auto w-full max-w-md flex-1 p-6 text-center">
        <p className="mt-16 text-muted-foreground">This inspection isn&apos;t on this device.</p>
        <Button asChild className="mt-4" size="lg">
          <Link href="/">Back to inspections</Link>
        </Button>
      </main>
    );

  const readOnly = inspection.status === "finalized";
  // Every change starts from the latest saved copy, so a slow lookup can't overwrite edits made meanwhile.
  const update = (fn: (i: Inspection) => Inspection) => {
    const latest = getInspection(inspection.id) ?? inspection;
    saveInspection(touch(fn(latest)));
  };
  const total = inspectionTotal(inspection);
  const openBlockers = blockers(inspection);

  function suggestMain() {
    update((i) => (i.property && i.sections[0] ? updateSection(i, i.sections[0].id, (s) => applySuggestions(s, suggestFromProperty(i.property!))) : i));
    toast("4 suggested values added", { description: "Check each one, then confirm or type your measurement." });
  }

  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-2 px-2">
          <Button asChild variant="ghost" size="lg" className="h-10 px-2">
            <Link href="/">
              <ChevronLeftIcon /> Inspections
            </Link>
          </Button>
          <div className="ml-auto">
            <OnlineBadge />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-3 pt-4 pb-40">
        {readOnly && (
          <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">
            <LockIcon className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">Finalized. Reopen it to make changes.</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => update((i) => ({ ...i, status: "draft", finalizedAt: undefined }))}
            >
              Reopen
            </Button>
          </div>
        )}

        <JobPanel
          inspection={inspection}
          readOnly={readOnly}
          onChange={(patch) => update((i) => ({ ...i, ...patch }))}
          onProperty={(p) => {
            update((i) => ({ ...i, property: p }));
            const first = getInspection(inspection.id)?.sections[0];
            if (p && first && DIMENSIONS.every((k) => first.fields[k].value === null)) suggestMain();
          }}
          onSuggestMain={suggestMain}
          onAerial={() => {
            update((i) =>
              i.property && i.sections[0]
                ? updateSection(i, i.sections[0].id, (s) => applySuggestions(s, simulateAerialFootprint(i.property!)))
                : i,
            );
            toast("Length and width suggested", { description: "Simulated aerial footprint. Confirm or edit each." });
          }}
        />

        <div className="flex items-baseline justify-between px-1 pt-2">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Sections</h2>
          <p className="text-[12px] text-muted-foreground">Avg height = (eave + peak) ÷ 2</p>
        </div>

        {inspection.sections.map((s, n) => (
          <SectionCard
            key={s.id}
            section={s}
            index={n}
            readOnly={readOnly}
            canRemove={inspection.sections.length > 1}
            onRename={(name) => update((i) => updateSection(i, s.id, (x) => ({ ...x, name })))}
            onValue={(k, v) => update((i) => updateSection(i, s.id, (x) => setMeasured(x, k, v, i.inspector.trim())))}
            onConfirm={(k) => update((i) => updateSection(i, s.id, (x) => confirmField(x, k, i.inspector.trim())))}
            onDuplicate={() => {
              update((i) => duplicateSection(i, s.id));
              toast(`Duplicated ${s.name || "section"}`);
            }}
            onRemove={() => {
              update((i) => removeSection(i, s.id));
              toast(`Removed ${s.name || "section"}`);
            }}
          />
        ))}

        {!readOnly && (
          <div className="rounded-2xl border border-dashed p-3">
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">Add a section</p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_NAMES.map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  size="lg"
                  className="h-11 justify-start"
                  onClick={() => {
                    const s = newSection(name);
                    update((i) => ({ ...i, sections: [...i.sections, s] }));
                    setTimeout(() => document.getElementById(`${s.id}-eave`)?.focus(), 60);
                  }}
                >
                  <PlusIcon /> {name}
                </Button>
              ))}
              <Button
                variant="outline"
                size="lg"
                className="col-span-2 h-11"
                onClick={() => {
                  const s = newSection(`Section ${inspection.sections.length + 1}`);
                  update((i) => ({ ...i, sections: [...i.sections, s] }));
                  setTimeout(() => {
                    const el = document.querySelector<HTMLInputElement>(`#section-${s.id} input[aria-label="Section name"]`);
                    el?.focus();
                    el?.select();
                  }, 60);
                }}
              >
                <PlusIcon /> Other section
              </Button>
            </div>
          </div>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-foreground text-background print:hidden">
        <div className="mx-auto flex w-full max-w-md items-center gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium tracking-wide uppercase opacity-70">
              Total · {inspection.sections.length} {inspection.sections.length === 1 ? "section" : "sections"}
            </p>
            <p className="text-3xl leading-tight font-bold tabular-nums" aria-live="polite">
              {cuFt(total)} <span className="text-lg font-semibold opacity-80">ft³</span>
            </p>
          </div>
          <Button
            size="lg"
            className="h-12 bg-background px-4 text-foreground hover:bg-background/90"
            onClick={() => router.push(`/inspection/summary?id=${inspection.id}`)}
          >
            <ClipboardCheckIcon />
            {readOnly ? "Summary" : openBlockers.length ? `Review · ${openBlockers.length} open` : "Review"}
          </Button>
        </div>
      </div>
    </>
  );
}
