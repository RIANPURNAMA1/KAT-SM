import Link from "next/link";
import { Briefcase, CalendarDays, ChevronDown, Link2, Settings2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { CopyLink } from "@/app/affiliate/CopyLink";

type L = { label: string; path: string };
type Group = { key: string; title: string; code?: string; manage: string; links: L[] };

function Group({ g, icon: Icon }: { g: Group; icon: typeof Link2 }) {
  return (
    <details open className="group min-w-0 overflow-hidden rounded-2xl lg:rounded-md border border-slate-200/80 bg-white shadow-card">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 p-3 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="h-[18px] w-[18px]" /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13.5px] font-semibold text-ink">{g.title}</span>
          <span className="block text-[11px] text-ink-500">{g.code ? `${g.code} · ` : ""}{g.links.length} link</span>
        </span>
        <Link href={g.manage} title="Kelola link" aria-label="Kelola link" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-slate-100 hover:text-primary"><Settings2 className="h-4 w-4" /></Link>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="min-w-0 space-y-1.5 border-t border-slate-100 p-2.5">
        {g.links.map((l) => (
          <li key={l.label} className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 py-2 pl-3 pr-2">
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-xs font-semibold text-ink">{l.label}</p>
              <p className="truncate font-mono text-[10px] text-ink-500" title={l.path}>{l.path}</p>
            </div>
            <CopyLink path={l.path} compact />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Pintasan link promosi: link utama + link bernama yang sudah dibuat, per program dan per event. */
export async function PromoLinksCard({ affiliateId, code, single }: { affiliateId: number; code: string | null; single?: boolean }) {
  if (!code) return null;
  const [products, plinks, elinks] = await Promise.all([
    prisma.affiliateProduct.findMany({ where: { affiliateId }, include: { product: { select: { id: true, code: true, name: true } } }, orderBy: { assignedAt: "asc" } }),
    prisma.affiliateLink.findMany({ where: { affiliateId }, orderBy: { createdAt: "asc" } }),
    prisma.eventLink.findMany({ where: { affiliateId }, include: { event: { select: { id: true, name: true, slug: true } } }, orderBy: { createdAt: "asc" } }),
  ]);

  const programs: Group[] = products.map(({ product: p }) => {
    const base = `/r/${code}/${p.code}`;
    return {
      key: `p${p.id}`, title: p.name, code: p.code, manage: `/affiliate/program/${p.code}`,
      links: [{ label: "Link utama", path: base }, ...plinks.filter((l) => l.productId === p.id).map((l) => ({ label: l.label, path: `${base}?utm_source=${encodeURIComponent(l.source)}&utm_medium=affiliate` }))],
    };
  });
  const evMap = new Map<number, Group>();
  for (const l of elinks) {
    const base = `/tiket/${l.event.slug}?ref=${code}`;
    const g = evMap.get(l.event.id) ?? { key: `e${l.event.id}`, title: l.event.name, manage: `/affiliate/events/${l.event.id}`, links: [{ label: "Link utama", path: base }] };
    g.links.push({ label: l.label, path: `${base}&utm_source=${encodeURIComponent(l.source)}` });
    evMap.set(l.event.id, g);
  }
  const events = [...evMap.values()];
  if (programs.length === 0 && events.length === 0) return null;

  return (
    <section className="min-w-0 space-y-3">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">Link Promosi Saya</h2>
        <p className="text-xs text-ink-500">Salin link per program dan event. Ikon gerigi untuk mengelola link.</p>
      </div>
      <div className={single ? "grid grid-cols-[minmax(0,1fr)] gap-3" : "grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2"}>
        {programs.map((g) => <Group key={g.key} g={g} icon={Briefcase} />)}
        {events.map((g) => <Group key={g.key} g={g} icon={CalendarDays} />)}
      </div>
    </section>
  );
}
