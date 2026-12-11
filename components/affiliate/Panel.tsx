import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Kartu polos (bukan Card bawaan) agar radius seragam xl di mobile; tidak ditimpa aturan data-card di layout. */
export function Panel({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("!rounded-xl border border-slate-200/70 bg-white shadow-card", className)} {...p} />;
}
