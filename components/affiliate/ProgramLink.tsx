"use client";

import Link from "next/link";
import { useState } from "react";
import { ComingSoonDialog } from "./ComingSoonDialog";

/** Tautan kartu program. Bila program ditandai "Coming soon" (belum terintegrasi), klik membuka popup, bukan halaman detail. */
export function ProgramLink({ href, comingSoon, name, className, children }: { href: string; comingSoon?: boolean; name: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!comingSoon) return <Link href={href} className={className}>{children}</Link>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${className ?? ""} w-full text-left`}>{children}</button>
      {open && <ComingSoonDialog onClose={() => setOpen(false)} text={<>Program <b className="text-slate-700">{name}</b> belum tersedia dan masih dalam proses integrasi. Nantikan segera ya!</>} />}
    </>
  );
}
