"use client";

import { useRef, useState } from "react";
import { CopyIcon, EllipsisVerticalIcon, PencilIcon, Trash2Icon, TriangleAlertIcon, InfoIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NumberField } from "./number-field";
import { sectionVolume } from "@/lib/core/calc";
import { isUnconfirmedSuggestion, SOURCE_LABEL } from "@/lib/core/inspection";
import { LABELS, sectionDimensions, validateSection } from "@/lib/core/validate";
import { DIMENSIONS, type Dimension, type Section } from "@/lib/core/types";
import { cuFt, ft, pct } from "@/lib/format";

const SHORT: Record<Dimension, string> = { eave: "Eave height", peak: "Peak height", length: "Length", width: "Width" };

export function SectionCard({
  section,
  index,
  readOnly,
  canRemove,
  onRename,
  onValue,
  onConfirm,
  onDuplicate,
  onRemove,
}: {
  section: Section;
  index: number;
  readOnly?: boolean;
  canRemove: boolean;
  onRename: (name: string) => void;
  onValue: (key: Dimension, v: number | null) => void;
  onConfirm: (key: Dimension) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const issues = validateSection(section);
  const result = sectionVolume(sectionDimensions(section));
  const sectionIssues = issues.filter((i) => i.field === "section");
  const pending = DIMENSIONS.filter((k) => isUnconfirmedSuggestion(section.fields[k]));
  const suggested = DIMENSIONS.filter((k) => section.fields[k].suggestion);
  const hasValues = DIMENSIONS.some((k) => section.fields[k].value !== null);
  const hasError = issues.some((i) => i.level === "error");

  return (
    <section
      id={`section-${section.id}`}
      className="scroll-mt-20 rounded-2xl border bg-card shadow-[0_1px_0_oklch(0_0_0/0.04)]"
      aria-label={section.name || `Section ${index + 1}`}
    >
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground tabular-nums">
          {index + 1}
        </span>
        <input
          ref={nameRef}
          value={section.name}
          readOnly={readOnly}
          onChange={(e) => onRename(e.target.value)}
          placeholder="Section name"
          aria-label="Section name"
          className="h-10 min-w-0 flex-1 rounded-md bg-transparent px-1 text-lg font-semibold outline-none focus-visible:bg-muted"
        />
        {!readOnly && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label={`Options for ${section.name}`}>
                <EllipsisVerticalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
              <DropdownMenuItem className="h-10" onSelect={() => setTimeout(() => nameRef.current?.select(), 50)}>
                <PencilIcon /> Rename
              </DropdownMenuItem>
              <DropdownMenuItem className="h-10" onSelect={onDuplicate}>
                <CopyIcon /> Duplicate
              </DropdownMenuItem>
              {canRemove && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="h-10"
                    variant="destructive"
                    onSelect={() => (hasValues ? setConfirmRemove(true) : onRemove())}
                  >
                    <Trash2Icon /> Remove
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      {pending.length > 0 && !readOnly && (
        <div className="mx-3 mt-3 rounded-lg bg-suggest px-3 py-2 text-[13px] text-suggest-foreground">
          <p className="font-medium">
            {pending.length} suggested {pending.length === 1 ? "value" : "values"}. Check each one, then confirm it or type
            the measured number.
          </p>
          <button
            type="button"
            className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold underline underline-offset-2"
            onClick={() => setShowWhy((v) => !v)}
            aria-expanded={showWhy}
          >
            <InfoIcon className="size-3.5" aria-hidden /> {showWhy ? "Hide" : "Where these numbers come from"}
          </button>
        </div>
      )}
      {showWhy && suggested.length > 0 && (
        <ul className="mx-3 mt-2 space-y-1.5 rounded-lg border border-dashed border-suggest-border px-3 py-2 text-[12px] text-muted-foreground">
          {suggested.map((k) => {
            const s = section.fields[k].suggestion!;
            return (
              <li key={k}>
                <span className="font-semibold text-foreground">
                  {LABELS[k]} {ft(s.value)} ft
                </span>{" "}
                · {SOURCE_LABEL[s.source]} · {pct(s.confidence)} confidence. {s.basis}
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-x-1 gap-y-1 p-2">
        {DIMENSIONS.map((k) => (
          <NumberField
            key={k}
            id={`${section.id}-${k}`}
            label={SHORT[k]}
            field={section.fields[k]}
            issues={issues.filter((i) => i.field === k)}
            readOnly={readOnly}
            onChange={(v) => onValue(k, v)}
            onConfirm={() => onConfirm(k)}
          />
        ))}
      </div>

      {sectionIssues.map((i) => (
        <p key={i.message} className="mx-3 mb-2 flex items-start gap-1.5 text-[12px] font-medium text-warn-foreground">
          <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {i.message}
        </p>
      ))}

      <footer className="flex items-end justify-between gap-3 rounded-b-2xl border-t bg-muted/60 px-4 py-3">
        <div>
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Avg height</p>
          <p className="text-base font-semibold tabular-nums">
            {result.averageHeight === null ? "–" : `${ft(result.averageHeight)} ft`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Volume</p>
          <p className={hasError ? "text-xl font-bold text-destructive tabular-nums" : "text-xl font-bold tabular-nums"}>
            {result.volume === null ? "–" : `${cuFt(result.volume)} ft³`}
          </p>
        </div>
      </footer>

      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {section.name || "this section"}?</DialogTitle>
            <DialogDescription>Its measurements will be deleted and the total will go down.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Keep it
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              size="lg"
              onClick={() => {
                setConfirmRemove(false);
                onRemove();
              }}
            >
              Remove section
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
