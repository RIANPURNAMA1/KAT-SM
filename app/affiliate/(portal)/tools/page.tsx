import Link from "next/link";
import { FolderOpen, Sparkles } from "lucide-react";
import { Card } from "@/components/ui";

export const metadata = { title: "Tools Marketing" };

const ITEMS = [
  { href: "/affiliate/tools/bank-konten", icon: FolderOpen, title: "Bank Konten", text: "Gabung channel Telegram berisi kumpulan konten siap pakai." },
  { href: "/affiliate/tools/amunisi", icon: Sparkles, title: "Amunisi Promosi", text: "Video promosi, poster, caption, dan panduan pemakaiannya." },
];

export default function ToolsHome() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Tools Marketing</h1>
        <p className="text-sm text-slate-500">Perlengkapan untuk membantu promosi Anda.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href}>
            <Card className="flex h-full items-start gap-3 p-4 transition hover:shadow-soft">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><i.icon className="h-5 w-5" /></span>
              <div><p className="text-[15px] font-semibold text-slate-900">{i.title}</p><p className="mt-0.5 text-xs text-slate-500">{i.text}</p></div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
