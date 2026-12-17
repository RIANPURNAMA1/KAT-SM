"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Briefcase, CalendarDays, LayoutGrid, Zap } from "lucide-react";
import { GlassSearch, type GlassSearchLayer } from "@/components/liquid-glass/glass-search";
import { FEATURES } from "./FeatureSearch";

/**
 * Cari fitur versi kaca cair (pola demo GlassSearch: beberapa "lapisan" yang muncul sebagai tetesan).
 * Lapisan: Menu (semua fitur), Program (program yang diikuti), Event (event mendatang), Aksi (Analitik, Leaderboard).
 * Nilai item: "nav:<url>" membuka halaman, "ev:<nama>" memicu window event.
 */
export const LIGHT_SURFACE = { backgroundColor: "rgba(255,255,255,0.004)", borderRadius: 24 } as const;

export function BandSearch({ programs = [], events = [] }: { programs?: { code?: string; name: string }[]; events?: { id: number; name: string; location?: string | null }[] }) {
  const router = useRouter();
  const t = useTranslations("tools");
  const layers: GlassSearchLayer[] = [
    {
      value: "menu", label: "Menu", icon: <LayoutGrid />,
      items: FEATURES.map((f) => ({ value: `nav:${f.href}#${f.label}`, label: f.label, description: f.hint, keywords: f.keys.split(" ") })),
    },
    {
      value: "program", label: "Program", icon: <Briefcase />,
      items: programs.filter((p) => p.code).map((p) => ({ value: `nav:/member/program/${encodeURIComponent(p.code!)}`, label: p.name, description: `Program ${p.code}`, keywords: [p.code!.toLowerCase()] })),
    },
    {
      value: "event", label: "Event", icon: <CalendarDays />,
      items: events.map((e) => ({ value: `nav:/member/events/${e.id}`, label: e.name, description: e.location || t("band.upcomingEvent") })),
    },
    {
      value: "aksi", label: t("band.actions"), icon: <Zap />,
      items: [
        { value: "ev:open-analytics", label: t("band.openAnalytics"), description: t("band.openAnalyticsHint"), keywords: ["analitik", "grafik", "statistik"] },
        { value: "ev:toggle-main-dashboard", label: t("band.openLeaderboard"), description: t("band.openLeaderboardHint"), keywords: ["leaderboard", "peringkat", "rank"] },
      ],
    },
  ].filter((l) => (l.items?.length ?? 0) > 0);
  // Mesin kaca memilih nada terang/gelap dari latar terdekat yang berwarna (di sini pita biru = "gelap").
  // Latar putih yang nyaris transparan (tak terlihat) membuatnya membaca permukaan putih → kaca putih.
  return (
    <div className="band-search" style={LIGHT_SURFACE}>
    <GlassSearch
      label={t("band.searchLabel")}
      placeholder={t("band.searchPlaceholder")}
      layers={layers}
      limit={5}
      tint={0.96}
      className="w-full text-ink"
      empty={t("band.empty")}
      onAction={(item) => {
        const v = item.value;
        if (v.startsWith("ev:")) window.dispatchEvent(new Event(v.slice(3)));
        else router.push(v.slice(4).split("#")[0]);
      }}
    />
    </div>
  );
}
