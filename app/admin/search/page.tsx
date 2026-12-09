import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { prisma } from "@/lib/db";
import { can, getCurrentAdmin } from "@/lib/auth";
import { fmtDate, rupiah } from "@/lib/format";
import { normalizeWa } from "@/lib/utils";
import { Card, CardHeader, PageHeader, StatusBadge } from "@/components/ui";
import { FilterBar, sp1, type SP } from "@/components/list";

export const metadata = { title: "Pencarian" };

const TAKE = 10;

function Section({ title, children, count }: { title: string; children: ReactNode; count: number }) {
  if (count === 0) return null;
  return (
    <Card>
      <CardHeader title={title} subtitle={`${count} hasil${count === TAKE ? " (maks. ditampilkan)" : ""}`} />
      <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">{children}</ul>
    </Card>
  );
}

function Item({ href, title, sub, right }: { href: string; title: string; sub: string; right?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
        <span className="min-w-0">
          <span className="block truncate font-medium text-slate-900">{title}</span>
          <span className="block truncate text-xs text-slate-500">{sub}</span>
        </span>
        {right}
      </Link>
    </li>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");
  const sp = await searchParams;
  const q = sp1(sp, "q").trim();
  const waQ = /\d{6,}/.test(q) ? normalizeWa(q) : q;
  const ok = q.length >= 2;

  const [affiliates, leads, orders, events] = await Promise.all([
    ok && can(admin, "affiliate")
      ? prisma.affiliate.findMany({ where: { OR: [{ name: { contains: q } }, { email: { contains: q } }, { code: { contains: q } }, { whatsapp: { contains: waQ } }] }, take: TAKE, orderBy: { createdAt: "desc" } })
      : [],
    ok && can(admin, "lead")
      ? prisma.lead.findMany({ where: { OR: [{ name: { contains: q } }, { email: { contains: q } }, { whatsapp: { contains: waQ } }, { referralCode: { contains: q } }] }, include: { product: true }, take: TAKE, orderBy: { createdAt: "desc" } })
      : [],
    ok && can(admin, "sales")
      ? prisma.order.findMany({ where: { OR: [{ orderNo: { contains: q } }, { customerName: { contains: q } }, { customerEmail: { contains: q } }, { customerWhatsapp: { contains: waQ } }, { externalRef: { contains: q } }] }, take: TAKE, orderBy: { createdAt: "desc" } })
      : [],
    ok && can(admin, "event")
      ? prisma.event.findMany({ where: { OR: [{ name: { contains: q } }, { slug: { contains: q } }] }, take: TAKE, orderBy: { startAt: "desc" } })
      : [],
  ]);
  const total = affiliates.length + leads.length + orders.length + events.length;

  return (
    <>
      <PageHeader title="Pencarian" subtitle={q ? `Hasil untuk "${q}"` : "Cari affiliate, leads, order, atau event."} />
      <Card className="mb-5"><FilterBar sp={sp} placeholder="Nama, WhatsApp, email, kode affiliate, no. order..." /></Card>
      {q.length > 0 && !ok && <p className="text-sm text-slate-500">Masukkan minimal 2 karakter.</p>}
      {ok && total === 0 && <Card className="p-10 text-center text-sm text-slate-400">Tidak ada hasil.</Card>}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Section title="Affiliate" count={affiliates.length}>
          {affiliates.map((a) => <Item key={a.id} href={`/admin/affiliates/${a.id}`} title={a.name} sub={`${a.code ?? "belum berkode"} · ${a.whatsapp} · ${a.email}`} right={<StatusBadge status={a.status} />} />)}
        </Section>
        <Section title="Leads" count={leads.length}>
          {leads.map((l) => <Item key={l.id} href={`/admin/leads/${l.id}`} title={l.name} sub={`${l.product.code} · ${l.whatsapp} · ${fmtDate(l.createdAt)}`} right={<StatusBadge status={l.paymentStatus} />} />)}
        </Section>
        <Section title="Order" count={orders.length}>
          {orders.map((o) => <Item key={o.id} href={`/admin/sales/${o.id}`} title={`${o.orderNo} — ${o.customerName}`} sub={`${o.type} · ${rupiah(o.totalAmount)} · ${fmtDate(o.createdAt)}`} right={<StatusBadge status={o.status} />} />)}
        </Section>
        <Section title="Event" count={events.length}>
          {events.map((e) => <Item key={e.id} href={`/admin/events/${e.id}`} title={e.name} sub={`${e.category} · ${fmtDate(e.startAt)}`} right={<StatusBadge status={e.status} />} />)}
        </Section>
      </div>
    </>
  );
}
