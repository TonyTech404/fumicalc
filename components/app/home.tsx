"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRightIcon, FlaskConicalIcon, PlusIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OnlineBadge } from "./online-badge";
import { lastInspector, saveInspection, useInspections } from "@/lib/store";
import { applySuggestions, inspectionTotal, newInspection, newSection, setMeasured } from "@/lib/core/inspection";
import { SAMPLE_PROPERTIES } from "@/lib/core/property-data";
import { suggestFromProperty } from "@/lib/core/suggest";
import { blockers } from "@/lib/core/validate";
import type { Inspection } from "@/lib/core/types";
import { cuFt, dateTime } from "@/lib/format";

/** A half-done job: records suggestions waiting to be confirmed, plus a measured garage. */
function sampleJob(): Inspection {
  const who = lastInspector() || "Sam Carter";
  const property = SAMPLE_PROPERTIES[1];
  const base = newInspection(who);
  const main = applySuggestions(base.sections[0], suggestFromProperty(property));
  let garage = newSection("Garage");
  garage = setMeasured(garage, "eave", 9, who);
  garage = setMeasured(garage, "peak", 14, who);
  garage = setMeasured(garage, "length", 24, who);
  garage = setMeasured(garage, "width", 22, who);
  return { ...base, address: property.address, property, sections: [main, garage] };
}

export function Home() {
  const all = useInspections();
  const router = useRouter();

  function start(i: Inspection) {
    saveInspection(i);
    router.push(`/inspection?id=${i.id}`);
  }

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-md items-center px-4">
          <p className="text-lg font-bold tracking-tight">
            Fumi<span className="text-primary">Calc</span>
          </p>
          <div className="ml-auto">
            <OnlineBadge />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-6 px-4 pt-6 pb-12">
        <div>
          <h1 className="text-2xl leading-tight font-semibold text-balance">
            Measure a home, get total cubic feet.
          </h1>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Enter each section&apos;s eave, peak, length and width. FumiCalc checks the numbers and adds up the volume
            for the fumigation. It works without signal.
          </p>
        </div>

        <div className="grid gap-2">
          <Button size="lg" className="h-14 text-base" onClick={() => start(newInspection(lastInspector()))}>
            <PlusIcon /> New inspection
          </Button>
          <Button variant="outline" size="lg" className="h-12" onClick={() => start(sampleJob())}>
            <FlaskConicalIcon /> Try a sample job
          </Button>
        </div>

        <section aria-labelledby="history">
          <h2 id="history" className="px-1 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            On this device
          </h2>
          {all === null ? null : all.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No inspections yet. Saved inspections show up here, even offline.
            </p>
          ) : (
            <ul className="mt-3 divide-y overflow-hidden rounded-2xl border bg-card">
              {all.map((i) => {
                const finalized = i.status === "finalized";
                const open = finalized ? 0 : blockers(i).length;
                return (
                  <li key={i.id}>
                    <Link
                      href={finalized ? `/inspection/summary?id=${i.id}` : `/inspection?id=${i.id}`}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{i.address || "No address yet"}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">
                          {dateTime(i.updatedAt)} · {i.sections.length}{" "}
                          {i.sections.length === 1 ? "section" : "sections"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{cuFt(inspectionTotal(i))} ft³</p>
                        <p
                          className={
                            finalized
                              ? "text-[12px] font-medium text-primary"
                              : "text-[12px] font-medium text-suggest-foreground"
                          }
                        >
                          {finalized ? "Finalized" : open ? `Draft · ${open} open` : "Ready to finalize"}
                        </p>
                      </div>
                      <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <footer className="space-y-2 rounded-2xl bg-muted px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <WifiOffIcon className="size-3.5" aria-hidden /> Demo build
          </p>
          <p>
            Addresses and property records are made up. The aerial footprint is simulated. Nothing leaves this device: no
            login, no server.
          </p>
          <p>
            <a
              className="font-medium text-foreground underline underline-offset-2"
              href="https://github.com/TonyTech404/fumicalc"
            >
              Source and architecture notes
            </a>
          </p>
        </footer>
      </main>
    </>
  );
}
