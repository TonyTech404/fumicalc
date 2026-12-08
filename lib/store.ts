"use client";

// Local-first storage. Inspections live in this browser (localStorage) so the
// app works with no signal. A sync step would push these to the backend later;
// the shape is already plain JSON for that.

import { useSyncExternalStore } from "react";
import type { Inspection } from "./core/types";

const KEY = "fumicalc.inspections.v1";
const INSPECTOR_KEY = "fumicalc.inspector";

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: Inspection[] | null = null;

function read(): Inspection[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Inspection[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: Inspection[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep working in memory.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: Listener) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** All inspections, newest first. Null during the server render (nothing stored there). */
export function useInspections(): Inspection[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function getInspection(id: string): Inspection | undefined {
  return read().find((i) => i.id === id);
}

export function saveInspection(i: Inspection) {
  const rest = read().filter((x) => x.id !== i.id);
  write([i, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  if (i.inspector.trim()) localStorage.setItem(INSPECTOR_KEY, i.inspector.trim());
}

export function deleteInspection(id: string) {
  write(read().filter((x) => x.id !== id));
}

export function lastInspector(): string {
  try {
    return localStorage.getItem(INSPECTOR_KEY) ?? "";
  } catch {
    return "";
  }
}
