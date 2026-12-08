"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  CopyIcon,
  LockIcon,
  PencilIcon,
  PrinterIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteInspection, saveInspection, useInspections } from "@/lib/store";
import { inspectionTotal, sourceCounts, suggestionAccuracy, summaryText, touch } from "@/lib/core/inspection";
import { sectionVolume } from "@/lib/core/calc";
import { blockers, sectionDimensions } from "@/lib/core/validate";
import type { FieldValue } from "@/lib/core/types";
import { cuFt, dateTime, ft } from "@/lib/format";

function SourceMark({ f }: { f: FieldValue }) {
  if (f.source === "measured") return null;
  const ai = f.source === "ai-vision";
  return (
    <sup
      className={
        ai
          ? "ml-0.5 rounded bg-suggest-foreground px-1 text-[9px] font-bold text-white"
          : "ml-0.5 rounded bg-suggest-border px-1 text-[9px] font-bold text-white"
      }
      title={ai ? "Aerial AI suggestion (simulated), confirmed" : "Property records suggestion, confirmed"}
    >
      {ai ? "AI" : "R"}
    </sup>
  );
}

export function InspectionSummary() {
  const id = useSearchParams().get("id");
  const all = useInspections();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  const total = inspectionTotal(inspection);
  const open = blockers(inspection);
  const finalized = inspection.status === "finalized";
  const counts = sourceCounts(inspection);
  const acc = suggestionAccuracy(inspection);
  const editHref = `/inspection?id=${inspection.id}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(summaryText(inspection!));
      toast("Summary copied", { description: "Paste it into an email or the office system." });
    } catch {
      toast.error("Couldn't copy on this device");
    }
  }

  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-2 px-2">
          <Button asChild variant="ghost" size="lg" className="h-10 px-2">
            <Link href={editHref}>
              <ChevronLeftIcon /> {finalized ? "Measurements" : "Back to edit"}
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg" className="ml-auto h-10 px-3">
            <Link href="/">All inspections</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-3 pt-4 pb-12 print:max-w-none print:pt-0">
        <div className="px-1">
          <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
            Fumigation measurement {finalized ? "· Final" : "· Draft"}
          </p>
          <h1 className="mt-0.5 text-xl leading-snug font-semibold">{inspection.address || "No address yet"}</h1>
        </div>

        <div className="rounded-2xl bg-foreground px-4 py-4 text-background">
          <p className="text-[11px] font-medium tracking-wide uppercase opacity-70">Total volume</p>
          <p className="text-4xl font-bold tabular-nums">
            {cuFt(total)} <span className="text-xl font-semibold opacity-80">cu ft</span>
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
            <div>
              <dt className="opacity-60">Measured by</dt>
              <dd className="font-medium">{inspection.inspector || "–"}</dd>
            </div>
            <div>
              <dt className="opacity-60">{finalized ? "Finalized" : "Last change"}</dt>
              <dd className="font-medium">{dateTime(inspection.finalizedAt ?? inspection.updatedAt)}</dd>
            </div>
            <div>
              <dt className="opacity-60">Started</dt>
              <dd className="font-medium">{dateTime(inspection.createdAt)}</dd>
            </div>
            <div>
              <dt className="opacity-60">Sections</dt>
              <dd className="font-medium">{inspection.sections.length}</dd>
            </div>
          </dl>
        </div>

        {!finalized && open.length > 0 && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 print:hidden">
            <p className="flex items-center gap-2 font-semibold text-destructive">
              <CircleAlertIcon className="size-4" aria-hidden /> {open.length} to fix before finalizing
            </p>
            <ul className="mt-2 space-y-1">
              {open.slice(0, 8).map((b, n) => (
                <li key={n}>
                  <Link
                    href={b.sectionId ? `${editHref}#section-${b.sectionId}` : editHref}
                    className="block rounded-md py-1 text-[13px] text-foreground underline-offset-2 hover:underline"
                  >
                    {b.message}
                  </Link>
                </li>
              ))}
              {open.length > 8 && <li className="text-[13px] text-muted-foreground">and {open.length - 8} more</li>}
            </ul>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/70 text-left text-[11px] tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Section</th>
                <th className="px-2 py-2 text-right font-medium whitespace-nowrap">Avg ht</th>
                <th className="px-3 py-2 text-right font-medium">Volume</th>
              </tr>
            </thead>
            <tbody>
              {inspection.sections.map((s) => {
                const r = sectionVolume(sectionDimensions(s));
                const f = s.fields;
                return (
                  <tr key={s.id} className="border-t align-top">
                    <td className="px-3 py-2.5">
                      <p className="font-semibold">{s.name || "Unnamed section"}</p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground tabular-nums">
                        Eave {ft(f.eave.value)}
                        <SourceMark f={f.eave} /> · Peak {ft(f.peak.value)}
                        <SourceMark f={f.peak} /> · {ft(f.length.value)}
                        <SourceMark f={f.length} /> × {ft(f.width.value)}
                        <SourceMark f={f.width} /> ft
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap tabular-nums">
                      {r.averageHeight === null ? "–" : `${ft(r.averageHeight)} ft`}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {r.volume === null ? "–" : cuFt(r.volume)}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-foreground/20 bg-muted/40">
                <td className="px-3 py-2.5 font-semibold" colSpan={2}>
                  Total cubic feet
                </td>
                <td className="px-3 py-2.5 text-right font-bold tabular-nums">{cuFt(total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border bg-card p-4 text-[13px]">
          <p className="font-semibold">Where the numbers came from</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li>
              <span className="font-semibold text-foreground tabular-nums">{counts.measured}</span> measured by the
              inspector
            </li>
            {counts["property-data"] > 0 && (
              <li>
                <span className="font-semibold text-foreground tabular-nums">{counts["property-data"]}</span> from
                property records <sup className="rounded bg-suggest-border px-1 text-[9px] font-bold text-white">R</sup>,
                confirmed by the inspector
              </li>
            )}
            {counts["ai-vision"] > 0 && (
              <li>
                <span className="font-semibold text-foreground tabular-nums">{counts["ai-vision"]}</span> from aerial AI
                (simulated) <sup className="rounded bg-suggest-foreground px-1 text-[9px] font-bold text-white">AI</sup>,
                confirmed by the inspector
              </li>
            )}
          </ul>
          {acc.suggested > 0 && (
            <p className="mt-3 border-t pt-3 text-muted-foreground">
              Suggestions: {acc.suggested} offered, {acc.acceptedAsIs} accepted as-is, {acc.edited} changed after
              measuring. Tracking this over many jobs shows how far the AI can be trusted.
            </p>
          )}
        </div>

        <div className="grid gap-2 print:hidden">
          {!finalized ? (
            <Button
              size="lg"
              className="h-12 text-base"
              disabled={open.length > 0}
              onClick={() => {
                const now = new Date();
                saveInspection(touch({ ...inspection, status: "finalized", finalizedAt: now.toISOString() }, now));
                toast("Inspection finalized", { description: `${cuFt(total)} cu ft. Saved on this device.` });
              }}
            >
              <LockIcon /> Finalize {cuFt(total)} cu ft
            </Button>
          ) : (
            <p className="flex items-center justify-center gap-1.5 rounded-xl bg-secondary py-3 text-sm font-medium text-secondary-foreground">
              <LockIcon className="size-4" aria-hidden /> Finalized {dateTime(inspection.finalizedAt!)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" className="h-11" onClick={copy}>
              <CopyIcon /> Copy summary
            </Button>
            <Button variant="outline" size="lg" className="h-11" onClick={() => window.print()}>
              <PrinterIcon /> Print
            </Button>
          </div>
          {!finalized && (
            <Button asChild variant="ghost" size="lg" className="h-11">
              <Link href={editHref}>
                <PencilIcon /> Keep editing
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="lg" className="h-11 text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2Icon /> Delete inspection
          </Button>
        </div>
      </main>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this inspection?</DialogTitle>
            <DialogDescription>It is only stored on this device, so it can&apos;t be recovered.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Cancel
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              size="lg"
              onClick={() => {
                router.push("/");
                deleteInspection(inspection.id);
                toast("Inspection deleted");
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
