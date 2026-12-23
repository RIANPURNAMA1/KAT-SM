import Link from "next/link";
import { Briefcase, CalendarDays, ChevronDown, Link2, Settings2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { CopyLink } from "@/app/member/CopyLink";
import { getTranslations } from "next-intl/server";

type L = { label: string; path: string };
type Labels = { links: (n: number) => string; manage: string; more: string };
type Group = { key: string; title: string; code?: string; image?: string | null; manage: string; links: L[] };

function Group({ g, icon: Icon, labels }: { g: Group; icon: typeof Link2; labels: Labels }) {
  const [main, ...more] = g.links;
  return (
    <div className="dcard min-w-0 overflow-hidden !rounded-xl border border-slate-200/70 bg-white shadow-card">
      <div className="flex items-center gap-3 p-4 pb-3">
        {g.image
          /* eslint-disable-next-line @next/next/no-img-element */
          ? <img src={g.image} alt={g.title} className="h-11 w-[78px] shrink-0 rounded-xl object-cover ring-1 ring-black/5" />
          : <span className="grid h-11 w-11 shrink-0 place-items-center !rounded-xl bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-white shadow-soft"><Icon className="h-5 w-5" /></span>}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="line-clamp-1 text-[14px] font-semibold text-ink">{g.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-500">
            {g.code && <span className="rounded-md bg-primary-50 px-1.5 py-0.5 font-bold text-primary">{g.code}</span>}
            <span>{labels.links(g.links.length)}</span>
          </p>
        </div>
        <Link href={g.manage} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 text-[11.5px] font-semibold text-ink-700 hover:bg-slate-200"><Settings2 className="h-3.5 w-3.5" /> {labels.manage}</Link>
      </div>

      {/* Link utama: menonjol, satu tombol salin besar */}
      <div className="mx-4 mb-4 !rounded-xl bg-primary-50 p-3">
        <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary">{main.label}</p>
        <p className="mt-1 truncate font-mono text-[11.5px] text-ink-700" title={main.path}>{main.path}</p>
        <div className="mt-2.5"><CopyLink path={main.path} solid /></div>
      </div>

      {more.length > 0 && (
        <details className="group border-t border-slate-100">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[12px] font-semibold text-ink-700 [&::-webkit-details-marker]:hidden">
            <span>{labels.more} <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-ink-500">{more.length}</span></span>
            <ChevronDown className="h-4 w-4 text-ink-500 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="min-w-0 divide-y divide-slate-100 px-4 pb-2">
            {more.map((l) => (
              <li key={l.label} className="flex min-w-0 items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="truncate text-xs font-semibold text-ink">{l.label}</p>
                  <p className="truncate font-mono text-[10px] text-ink-500" title={l.path}>{l.path}</p>
                </div>
                <CopyLink path={l.path} compact />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Pintasan link promosi: link utama + link bernama yang sudah dibuat, per program dan per event. */
export async function PromoLinksCard({ affiliateId, code, single }: { affiliateId: number; code: string | null; single?: boolean }) {
  if (!code) return null;
  const t = await getTranslations("program.promoLinks");
  const mainLabel = t("mainLink");
  const labels: Labels = { links: (n) => t("linkCount", { count: n }), manage: t("manage"), more: t("moreLinks") };
  const [products, plinks, elinks] = await Promise.all([
    prisma.affiliateProduct.findMany({ where: { affiliateId, product: { comingSoon: false } }, include: { product: { select: { id: true, code: true, name: true, imageUrl: true } } }, orderBy: { assignedAt: "asc" } }),
    prisma.affiliateLink.findMany({ where: { affiliateId }, orderBy: { createdAt: "asc" } }),
    prisma.eventLink.findMany({ where: { affiliateId }, include: { event: { select: { id: true, name: true, slug: true } } }, orderBy: { createdAt: "asc" } }),
  ]);

  const programs: Group[] = products.map(({ product: p }) => {
    const base = `/r/${code}/${p.code}`;
    return {
      key: `p${p.id}`, title: p.name, code: p.code, image: p.imageUrl, manage: `/member/program/${p.code}`,
      links: [{ label: mainLabel, path: base }, ...plinks.filter((l) => l.productId === p.id).map((l) => ({ label: l.label, path: `${base}?utm_source=${encodeURIComponent(l.source)}&utm_medium=affiliate` }))],
    };
  });
  const evMap = new Map<number, Group>();
  for (const l of elinks) {
    const base = `/event/${l.event.slug}?ref=${code}`;
    const g = evMap.get(l.event.id) ?? { key: `e${l.event.id}`, title: l.event.name, manage: `/member/events/${l.event.id}`, links: [{ label: mainLabel, path: base }] };
    g.links.push({ label: l.label, path: `${base}&utm_source=${encodeURIComponent(l.source)}` });
    evMap.set(l.event.id, g);
  }
  const events = [...evMap.values()];
  if (programs.length === 0 && events.length === 0) return null;

  const total = programs.length + events.length;
  return (
    <details className="dcard dark-edge group min-w-0 !rounded-xl border border-slate-200/70 bg-white p-4 shadow-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <span className="grid h-10 w-10 shrink-0 place-items-center !rounded-xl bg-primary-50 text-primary"><Link2 className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold text-ink">{t("title")}</span>
          <span className="block text-xs text-ink-500">{t("summary", { count: total })}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className={`mt-4 ${single ? "grid grid-cols-[minmax(0,1fr)] gap-4" : "grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2"}`}>
        {programs.map((g) => <Group key={g.key} g={g} icon={Briefcase} labels={labels} />)}
        {events.map((g) => <Group key={g.key} g={g} icon={CalendarDays} labels={labels} />)}
      </div>
    </details>
  );
}
