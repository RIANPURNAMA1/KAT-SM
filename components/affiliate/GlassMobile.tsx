"use client";

/**
 * Pembungkus komponen Liquid Glass khusus tampilan mobile (< lg) di portal member.
 * Pola: versi lama tetap dirender untuk desktop (`max-lg:hidden`), versi kaca untuk mobile (`lg:hidden`),
 * sehingga tata letak & posisi tidak berubah dan desktop tidak tersentuh.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/** Tombol submit kaca (mobile) + tombol lama (desktop). Menampilkan status memproses dari form. */
export function GlassSubmit({ children, pendingText, desktopClassName, className }: { children: ReactNode; pendingText?: string; desktopClassName: string; className?: string }) {
  const t = useTranslations("dashboard.misc");
  const { pending } = useFormStatus();
  const label = pending ? pendingText ?? t("processing") : children;
  return (
    <>
      <button type="submit" disabled={pending} className={cn(desktopClassName, "max-lg:hidden")}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}{label}
      </button>
      <span className={cn("lg:hidden", className)}>
        <GlassButton type="submit" size="lg" material="tinted" disabled={pending} className="w-full bg-primary font-semibold text-white">
          {pending && <Loader2 className="animate-spin" />}{label}
        </GlassButton>
      </span>
    </>
  );
}

/** Tab berbasis tautan (?view=...) sebagai segmen kaca yang bisa digeser, khusus mobile. */
export function GlassLinkTabs({ label, items }: { label: string; items: { key: string; label: string; href: string; on: boolean; count?: number | null }[] }) {
  const router = useRouter();
  const cur = items.find((i) => i.on)?.key ?? items[0]?.key ?? null;
  return (
    <div className="scrollbar-none -mx-1 overflow-x-auto px-1 pb-1 lg:hidden">
      <GlassTabs
        aria-label={label} size="md" className="w-max" value={cur}
        onValueChange={(v) => { const t = items.find((i) => i.key === v); if (t) router.push(t.href, { scroll: false }); }}
        options={items.map((i) => ({ value: i.key, label: <span className="whitespace-nowrap">{i.label}{i.count != null && <span className="ml-1.5 text-[11px] opacity-70">{i.count}</span>}</span> }))}
      />
    </div>
  );
}

/** Kartu tautan: Card lama di desktop, GlassCard di mobile. Isi sama persis. */
export function GlassLinkCard({ href, className, desktopClassName, children }: { href: string; className?: string; desktopClassName: string; children: ReactNode }) {
  return (
    <Link href={href} className="block">
      <div data-card className={cn(desktopClassName, "max-lg:hidden")}>{children}</div>
      <GlassCard className={cn("rounded-[22px] lg:hidden", className)}>{children}</GlassCard>
    </Link>
  );
}

/** Tombol tautan kaca berwarna (mobile) + elemen lama (desktop). */
export function GlassLinkButton({ href, external, children, desktop, tone = "bg-primary text-white", className }: { href: string; external?: boolean; children: ReactNode; desktop: ReactNode; tone?: string; className?: string }) {
  return (
    <>
      <span className="max-lg:hidden">{desktop}</span>
      <span className={cn("lg:hidden", className)}>
        <GlassButton asChild size="lg" material="tinted" className={cn("w-full font-semibold", tone)}>
          {external ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <Link href={href}>{children}</Link>}
        </GlassButton>
      </span>
    </>
  );
}
