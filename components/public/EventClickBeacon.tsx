"use client";

import { useEffect } from "react";

/** Kirim satu beacon klik saat halaman tiket dibuka lewat link promosi member (?ref=KODE). */
export function EventClickBeacon({ slug, refCode, utm }: { slug: string; refCode: string; utm?: string | null }) {
  useEffect(() => {
    // Satu kali per tab untuk kombinasi event + ref + platform (refresh tidak menambah klik).
    const key = `katsm_evclick_${slug}_${refCode}_${utm ?? ""}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* storage diblokir: tetap kirim */ }
    fetch("/api/track/event-click", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Page-Referrer": document.referrer.slice(0, 500) },
      body: JSON.stringify({ slug, ref: refCode, utm: utm ?? null }),
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => {});
  }, [slug, refCode, utm]);
  return null;
}
