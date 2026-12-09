import Link from "next/link";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { videoKind } from "@/lib/services/onboarding";
import { CopyText } from "../../../CopyText";

export const metadata = { title: "Amunisi Promosi" };
export const dynamic = "force-dynamic";

export default async function AmunisiPage() {
  const rows = await prisma.promoMaterial.findMany({
    where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { product: { select: { id: true, name: true, code: true } }, event: { select: { id: true, name: true } } },
  });
  // Kelompokkan: per program, per event, lalu materi umum.
  type Row = (typeof rows)[number];
  const groups = new Map<string, { key: string; type: "Program" | "Event" | "Umum"; name: string; items: Row[] }>();
  for (const r of rows) {
    const g = r.product ? { key: `p${r.product.id}`, type: "Program" as const, name: r.product.name }
      : r.event ? { key: `e${r.event.id}`, type: "Event" as const, name: r.event.name }
      : { key: "umum", type: "Umum" as const, name: "Materi umum" };
    if (!groups.has(g.key)) groups.set(g.key, { ...g, items: [] });
    groups.get(g.key)!.items.push(r);
  }
  const order = { Program: 0, Event: 1, Umum: 2 };
  const list = [...groups.values()].sort((a, b) => order[a.type] - order[b.type] || a.name.localeCompare(b.name));

  const Text = ({ caption, description }: { caption: string | null; description: string | null }) => (<>
    {description && <p className="mt-2 text-xs text-slate-500">{description}</p>}
    {caption && (
      <div className="mt-3 rounded-md border border-slate-100 bg-slate-50 p-3">
        <p className="whitespace-pre-wrap text-xs text-slate-700">{caption}</p>
        <div className="mt-2"><CopyText text={caption} /></div>
      </div>
    )}
  </>);

  return (
    <div className="space-y-6">
      <Link href="/affiliate/tools" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Tools Marketing</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Amunisi Promosi</h1>
        <p className="text-sm text-slate-500">Video dan poster siap pakai, lengkap dengan caption yang bisa langsung disalin.</p>
      </div>

      {list.length === 0 && <Card className="p-4 text-center text-xs text-slate-500">Belum ada materi promosi.</Card>}

      {list.length > 1 && (
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Lompat ke grup">
          {list.map((g) => (
            <a key={g.key} href={`#${g.key}`} className="shrink-0 whitespace-nowrap rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-slate-300">{g.name}<span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{g.items.length}</span></a>
          ))}
        </nav>
      )}

      {list.map((g) => {
        const videos = g.items.filter((r) => r.kind === "VIDEO");
        const posters = g.items.filter((r) => r.kind === "POSTER");
        return (
          <section key={g.key} id={g.key} className="scroll-mt-20 space-y-3">
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${g.type === "Program" ? "bg-sky-50 text-sky-700" : g.type === "Event" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"}`}>{g.type}</span>
              <h2 className="text-base font-semibold text-slate-900">{g.name}</h2>
            </div>

            {videos.length > 0 && (
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
                {videos.map((v) => {
                  const k = videoKind(v.url);
                  return (
                    <Card key={v.id} className="p-4">
                      <p className="mb-3 text-sm font-semibold text-slate-900">{v.title}</p>
                      {k.kind === "youtube" ? (
                        <div className="aspect-video overflow-hidden rounded-md bg-black"><iframe src={`https://www.youtube.com/embed/${k.youtubeId}?rel=0`} title={v.title} allowFullScreen className="h-full w-full border-0" /></div>
                      ) : k.kind === "file" ? (
                        <video src={v.url} controls className="aspect-video w-full rounded-md bg-black" />
                      ) : (
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><ExternalLink className="h-4 w-4" /> Buka video</a>
                      )}
                      <Text caption={v.caption} description={v.description} />
                    </Card>
                  );
                })}
              </div>
            )}

            {posters.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {posters.map((p) => (
                  <Card key={p.id} className="p-3 sm:p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.title} className="w-full rounded-md border border-slate-200 object-cover" />
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="line-clamp-2 text-[13px] font-semibold text-slate-900 sm:text-sm">{p.title}</p>
                      <a href={p.url} download title="Unduh" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /><span className="hidden sm:inline"> Unduh</span></a>
                    </div>
                    <Text caption={p.caption} description={p.description} />
                  </Card>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
