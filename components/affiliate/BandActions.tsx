"use client";

import { BarChart3, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { LIGHT_SURFACE } from "./BandSearch";

const fire = (ev: string) => () => window.dispatchEvent(new Event(ev));

/** Tombol ikon analitik di sisi kanan kolom cari (pita biru dashboard mobile). */
export function AnalyticsIconButton() {
  const t = useTranslations("tools");
  return (
    <span className="block rounded-full" style={LIGHT_SURFACE}>
      <GlassButton aria-label={t("band.analytics")} title={t("band.analytics")} tint={0.96} className="!h-12 !w-12 !min-w-12 !px-0 text-primary" onClick={fire("open-analytics")}>
        <BarChart3 />
      </GlassButton>
    </span>
  );
}

/** Tombol Leaderboard selebar pita, di bawah kolom cari. */
export function LeaderboardButton() {
  return (
    <GlassButton size="lg" material="tinted" icon={<Trophy />} iconPosition="start" className="mt-2.5 w-full bg-white font-semibold text-primary" onClick={fire("toggle-main-dashboard")}>
      Leaderboard
    </GlassButton>
  );
}
