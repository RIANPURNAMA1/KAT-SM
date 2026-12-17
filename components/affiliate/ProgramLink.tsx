"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ComingSoonDialog } from "./ComingSoonDialog";

/** Tautan kartu program. Bila program ditandai "Coming soon" (belum terintegrasi), klik membuka popup, bukan halaman detail. */
export function ProgramLink({ href, comingSoon, name, className, children }: { href: string; comingSoon?: boolean; name: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("program");
  if (!comingSoon) return <Link href={href} className={className}>{children}</Link>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${className ?? ""} w-full text-left`}>{children}</button>
      {open && <ComingSoonDialog onClose={() => setOpen(false)} text={t.rich("comingSoonText", { name, b: (c) => <b className="text-slate-700">{c}</b> })} />}
    </>
  );
}
