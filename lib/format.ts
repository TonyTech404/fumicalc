export const cuFt = (n: number) => Math.round(n).toLocaleString("en-US");

export const ft = (n: number | null) =>
  n === null ? "–" : Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "");

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export const pct = (n: number) => `${Math.round(n * 100)}%`;
