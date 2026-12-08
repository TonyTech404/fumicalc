"use client";

import { useId, useState } from "react";
import { CheckIcon, SparklesIcon, FileTextIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { FieldValue } from "@/lib/core/types";
import type { Issue } from "@/lib/core/validate";
import { isUnconfirmedSuggestion } from "@/lib/core/inspection";
import { ft, pct } from "@/lib/format";

const toText = (v: number | null) => (v === null ? "" : String(v));
const parse = (t: string): number | null => {
  const s = t.trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

export function NumberField({
  id,
  label,
  field,
  issues,
  readOnly,
  onChange,
  onConfirm,
}: {
  id: string;
  label: string;
  field: FieldValue;
  issues: Issue[];
  readOnly?: boolean;
  onChange: (v: number | null) => void;
  onConfirm: () => void;
}) {
  const hintId = useId();
  // Keep the typed text locally so "12." survives while typing; resync when the value changes from outside.
  const [text, setText] = useState(toText(field.value));
  const [prev, setPrev] = useState(field.value);
  if (field.value !== prev) {
    setPrev(field.value);
    if (parse(text) !== field.value) setText(toText(field.value));
  }

  const pending = isUnconfirmedSuggestion(field);
  const error = issues.find((i) => i.level === "error");
  const warning = issues.find((i) => i.level === "warning");
  const sug = field.suggestion;
  const SourceIcon = field.source === "ai-vision" || sug?.source === "ai-vision" ? SparklesIcon : FileTextIcon;

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-xl p-2 transition-colors",
        pending && "bg-suggest outline-1 outline-dashed outline-suggest-border",
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          "flex items-center gap-1 text-[13px] font-medium text-muted-foreground",
          pending && "text-suggest-foreground",
        )}
      >
        {label}
        {pending && <SourceIcon className="size-3.5" aria-label="Suggested" />}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          readOnly={readOnly}
          aria-invalid={!!error}
          aria-describedby={hintId}
          value={text}
          placeholder="0"
          onChange={(e) => {
            const t = e.target.value;
            if (!/^[0-9]*[.,]?[0-9]*$/.test(t)) return;
            setText(t);
            const n = parse(t);
            onChange(n === null ? null : Number.isNaN(n) ? null : n);
          }}
          className={cn(
            "h-14 w-full rounded-lg border bg-card pr-10 pl-3 text-2xl font-semibold tabular-nums outline-none transition-colors",
            "placeholder:text-muted-foreground/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
            "border-input",
            pending && "border-suggest-border border-dashed text-suggest-foreground",
            error && "border-destructive ring-3 ring-destructive/15",
            readOnly && "bg-muted",
          )}
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-muted-foreground">
          ft
        </span>
      </div>
      <div id={hintId} className="min-h-0 text-[12px] leading-snug">
        {error ? (
          <p className="font-medium text-destructive">{error.message}</p>
        ) : pending && !readOnly ? (
          <>
          <p className="mb-1 font-semibold text-suggest-foreground">
            Suggested · {pct(sug?.confidence ?? 0)} sure
          </p>
          <Button
            type="button"
            size="lg"
            onClick={onConfirm}
            className="h-10 w-full bg-suggest-foreground text-white hover:bg-suggest-foreground/90"
          >
            <CheckIcon /> Confirm {ft(field.value)} ft
          </Button>
          </>
        ) : warning ? (
          <p className="font-medium text-warn-foreground">{warning.message}</p>
        ) : field.source !== "measured" && field.confirmedBy ? (
          <p className="flex items-center gap-1 text-primary">
            <CheckIcon className="size-3.5" aria-hidden /> Confirmed {field.source === "ai-vision" ? "AI" : "records"} value
          </p>
        ) : field.source === "measured" && sug && field.value !== null && field.value !== sug.value ? (
          <p className="text-muted-foreground">Measured. Suggested was {ft(sug.value)}</p>
        ) : null}
      </div>
    </div>
  );
}
