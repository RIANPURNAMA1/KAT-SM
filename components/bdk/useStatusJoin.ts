"use client";

import { useEffect, useState } from "react";
import { EVENT_OPTIONS, eventLabel, type StatusOption } from "@/lib/bdk-ui/event";

let cache: StatusOption[] | null = null;
const listeners = new Set<(l: StatusOption[]) => void>();

/** Muat ulang daftar dari server dan beri tahu semua komponen yang memakainya. */
export async function refreshStatusJoin() {
  try {
    const res = await fetch("/api/bdk/status-join", { cache: "no-store" });
    const json = await res.json();
    if (json?.success && Array.isArray(json.data)) {
      cache = json.data as StatusOption[];
      listeners.forEach((fn) => fn(cache!));
    }
  } catch {
    /* tetap pakai data sebelumnya */
  }
}

export function useStatusJoin() {
  const [options, setOptions] = useState<StatusOption[]>(cache ?? EVENT_OPTIONS);
  useEffect(() => {
    listeners.add(setOptions);
    refreshStatusJoin();
    return () => {
      listeners.delete(setOptions);
    };
  }, []);
  return { options, label: (v: string | null | undefined) => eventLabel(v, options) };
}
