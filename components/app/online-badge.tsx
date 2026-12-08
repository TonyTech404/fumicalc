"use client";

import { CloudOffIcon, HardDriveIcon } from "lucide-react";
import { useOnline } from "./hooks";

/** Inspections always save to the device; this tells the inspector whether they have signal. */
export function OnlineBadge() {
  const online = useOnline();
  return online ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[12px] font-medium text-secondary-foreground">
      <HardDriveIcon className="size-3.5" aria-hidden /> Saved on device
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-suggest px-2.5 py-1 text-[12px] font-semibold text-suggest-foreground">
      <CloudOffIcon className="size-3.5" aria-hidden /> Offline · saved on device
    </span>
  );
}
