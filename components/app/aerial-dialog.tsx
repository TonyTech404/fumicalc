"use client";

import { useState } from "react";
import { SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { simulateAerialFootprint } from "@/lib/core/suggest";
import type { PropertyRecord } from "@/lib/core/types";
import { ft, pct } from "@/lib/format";

/** A drawn top-down view of the lot. No photo, no model: this shows the flow a vision model would plug into. */
function AerialSketch({ p }: { p: PropertyRecord }) {
  const W = 320;
  const H = 220;
  const scale = Math.min(200 / p.footprint.length, 130 / p.footprint.width);
  const w = p.footprint.length * scale;
  const h = p.footprint.width * scale;
  const x = (W - w) / 2;
  const y = (H - h) / 2 - 6;
  const inset = Math.min(w, h) / 2;
  const roof =
    p.roofType === "hip"
      ? `M${x},${y} L${x + inset},${y + h / 2} L${x + w - inset},${y + h / 2} L${x + w},${y} M${x},${y + h} L${x + inset},${y + h / 2} M${x + w - inset},${y + h / 2} L${x + w},${y + h}`
      : p.roofType === "gable"
        ? `M${x},${y + h / 2} L${x + w},${y + h / 2}`
        : "";
  const a = simulateAerialFootprint(p);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg" role="img" aria-label="Simulated aerial view with traced roof outline">
      <rect width={W} height={H} fill="oklch(0.72 0.09 140)" />
      <rect x="0" y={H - 26} width={W} height="26" fill="oklch(0.55 0.01 250)" />
      <rect x={x + w - 46} y={y + h} width="34" height={H - 26 - (y + h)} fill="oklch(0.82 0.01 90)" />
      <circle cx="40" cy="40" r="22" fill="oklch(0.55 0.1 145)" />
      <circle cx={W - 36} cy="56" r="18" fill="oklch(0.55 0.1 145)" />
      <rect x={x} y={y} width={w} height={h} fill="oklch(0.5 0.03 40)" />
      {roof && <path d={roof} stroke="oklch(0.38 0.03 40)" strokeWidth="2" fill="none" />}
      <rect
        className="trace"
        x={x - 3}
        y={y - 3}
        width={w + 6}
        height={h + 6}
        fill="none"
        stroke="oklch(0.85 0.17 90)"
        strokeWidth="3"
        pathLength={400}
      />
      <text x={x + w / 2} y={y - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill="white">
        {ft(a.length.value)} ft
      </text>
      <text
        x={x + w + 10}
        y={y + h / 2}
        fontSize="12"
        fontWeight="700"
        fill="white"
        transform={`rotate(90 ${x + w + 10} ${y + h / 2})`}
        textAnchor="middle"
      >
        {ft(a.width.value)} ft
      </text>
      <text x="8" y={H - 9} fontSize="10" fill="white" opacity="0.9">
        SIMULATED · drawing, not a photo
      </text>
    </svg>
  );
}

export function AerialDialog({
  property,
  sectionName,
  onApply,
}: {
  property: PropertyRecord;
  sectionName: string;
  onApply: () => void;
}) {
  const [open, setOpen] = useState(false);
  const a = simulateAerialFootprint(property);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="h-11 w-full">
          <SparklesIcon /> Aerial footprint (simulated)
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Aerial footprint</DialogTitle>
          <DialogDescription>
            Simulated suggestion. No photo was used and no model ran. In the real app a vision model traces the roof
            outline on aerial imagery and suggests length and width.
          </DialogDescription>
        </DialogHeader>
        <AerialSketch p={property} />
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-muted px-3 py-2">
            <dt className="text-xs text-muted-foreground">Length</dt>
            <dd className="font-semibold tabular-nums">
              {ft(a.length.value)} ft · {pct(a.length.confidence)}
            </dd>
          </div>
          <div className="rounded-lg bg-muted px-3 py-2">
            <dt className="text-xs text-muted-foreground">Width</dt>
            <dd className="font-semibold tabular-nums">
              {ft(a.width.value)} ft · {pct(a.width.confidence)}
            </dd>
          </div>
        </dl>
        <DialogFooter>
          <Button
            size="lg"
            className="h-11"
            onClick={() => {
              onApply();
              setOpen(false);
            }}
          >
            Suggest for {sectionName || "main section"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
