import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Normalisasi nomor WhatsApp Indonesia ke format 62xxxxxxxx. */
export function normalizeWa(input: string): string {
  let d = (input || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export function randomCode(len = 8, alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Bagi aman: null jika pembagi 0 (ditampilkan "N/A"). */
export function safeDiv(a: number, b: number): number | null {
  return b === 0 ? null : a / b;
}

export function toInt(v: FormDataEntryValue | null | undefined, def = 0): number {
  const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) ? n : def;
}

export function str(v: FormDataEntryValue | null | undefined): string {
  return String(v ?? "").trim();
}

export function optStr(v: FormDataEntryValue | null | undefined): string | null {
  const s = str(v);
  return s.length ? s : null;
}
