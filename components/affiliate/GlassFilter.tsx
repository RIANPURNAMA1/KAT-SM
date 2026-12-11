"use client";

import Link from "next/link";
import { GlassButtonGroup, GlassButtonGroupItem } from "@/components/liquid-glass/glass-button-group";
import { cn } from "@/lib/utils";

/** Filter segmen (mis. Semua | Program | Event) sebagai satu badan kaca. Hanya untuk mobile; item aktif berwarna utama. */
export function GlassFilter({ label, items }: { label: string; items: { key: string; label: string; href: string; on: boolean }[] }) {
  return (
    <GlassButtonGroup aria-label={label} size="md" className="w-full [&>*]:flex-1">
      {items.map((i) => (
        <GlassButtonGroupItem key={i.key} asChild className={cn("justify-center font-semibold", i.on ? "!bg-primary !text-white rounded-full" : "text-ink-700")}>
          <Link href={i.href} scroll={false} aria-current={i.on ? "page" : undefined}>{i.label}</Link>
        </GlassButtonGroupItem>
      ))}
    </GlassButtonGroup>
  );
}
