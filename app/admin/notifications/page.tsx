import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Bell } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { FilterBar, FilterSelect, Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { cn } from "@/lib/utils";
import { deleteOld, generateReminders, markAllRead, markRead } from "./actions";

export const metadata = { title: "Notifikasi" };

const NOTIF_TYPES: Record<string, string> = {
  AFFILIATE_NEW: "Affiliate baru", AFFILIATE_REVIEWED: "Review affiliate", PAYMENT_IN: "Pembayaran masuk",
  PAYMENT_VERIFY: "Perlu verifikasi", COMMISSION: "Komisi", TICKET_SOLD_OUT: "Kuota tiket habis",
  EVENT_SOON: "Event mendekat", BP_NEW: "Presentasi", LEAD_NEW: "Lead baru", PASSWORD_RESET: "Reset password",
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("notification");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const tab = sp1(sp, "tab") === "unread" ? "unread" : "all";
  const q = sp1(sp, "q");
  const where: Prisma.NotificationWhereInput = {
    ...(tab === "unread" ? { isRead: false } : {}),
    ...(sp1(sp, "type") ? { type: sp1(sp, "type") } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { message: { contains: q } }] } : {}),
  };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { isRead: false } }),
  ]);
  const canUpdate = can(admin, "notification", "update");

  return (
    <>
      <PageHeader
        title="Notifikasi"
        subtitle="Notifikasi internal sistem: affiliate, pembayaran, komisi, tiket, event & presentasi."
        actions={canUpdate && (
          <>
            <ActionButton action={generateReminders} label="Cek pengingat event" size="md" />
            <ActionButton action={markAllRead} label="Tandai semua dibaca" size="md" variant="primary" />
            {can(admin, "notification", "delete") && <ActionButton action={deleteOld} label="Hapus lama" size="md" variant="ghost" confirm="Hapus notifikasi yang sudah dibaca & berumur lebih dari 30 hari?" />}
          </>
        )}
      />
      <Card>
        <Tabs active={tab} items={[
          { key: "all", label: "Semua", href: "/admin/notifications" },
          { key: "unread", label: "Belum dibaca", href: "/admin/notifications?tab=unread", count: unread },
        ]} />
        <FilterBar sp={sp} placeholder="Cari notifikasi...">
          {tab === "unread" && <input type="hidden" name="tab" value="unread" />}
          <FilterSelect name="type" sp={sp} all="Semua jenis" options={Object.entries(NOTIF_TYPES)} />
        </FilterBar>
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {items.length === 0 && <li className="px-5 py-12 text-center text-sm text-slate-400">Tidak ada notifikasi.</li>}
          {items.map((n) => (
            <li key={n.id} className={cn("flex items-start gap-3 px-5 py-4", !n.isRead && "bg-brand-50/40")}>
              <span className={cn("mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md", n.isRead ? "bg-slate-100 text-slate-400" : "bg-brand-100 text-brand-600")}>
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-900">{n.title}</p>
                  <Badge tone="slate">{NOTIF_TYPES[n.type] ?? n.type}</Badge>
                  {!n.isRead && <Badge tone="blue">Baru</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                <p className="mt-1 text-xs text-slate-400">{fmtDateTime(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {n.link && <Link href={n.link} className="text-xs font-semibold text-brand-600 hover:underline">Buka</Link>}
                {canUpdate && !n.isRead && <ActionButton action={markRead} fields={{ id: n.id }} label="Dibaca" variant="ghost" />}
              </div>
            </li>
          ))}
        </ul>
        <Pagination sp={sp} total={total} basePath="/admin/notifications" />
      </Card>
    </>
  );
}
