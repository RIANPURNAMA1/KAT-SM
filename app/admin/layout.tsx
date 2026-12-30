import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin, can } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NAV } from "@/components/shell/nav";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import Link from "next/link";
import { getMaintenance } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(admin, i.module, "view")) })).filter((g) => g.items.length);
  const [pendingAffiliates, pendingPayments, unreadNotif, pendingProposals] = await Promise.all([
    can(admin, "affiliate") ? prisma.affiliate.count({ where: { status: "PENDING" } }) : 0,
    can(admin, "payment") ? prisma.payment.count({ where: { status: "PENDING_VERIFICATION" } }) : 0,
    can(admin, "notification") ? prisma.notification.count({ where: { isRead: false } }) : 0,
    can(admin, "event") ? prisma.eventProposal.count({ where: { status: "PENDING" } }) : 0,
  ]);
  const badges = { pendingAffiliates, pendingPayments, unreadNotif, pendingProposals };
  const canSettings = can(admin, "setting");
  const canKeuangan = can(admin, "bdk_finance");
  const maintenance = await getMaintenance();

  return (
    <div className="app-backdrop min-h-screen p-0">
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("katsm_theme")==="dark")document.documentElement.classList.add("app-dark")}catch(e){}` }} />
      <div className="app-frame min-h-screen rounded-none border-0 px-2 pb-3 pt-[4.25rem] shadow-none">
        <Suspense>
          <Topbar
            admin={{ name: admin.name, email: admin.email, roleName: admin.roleName }}
            unread={unreadNotif} pendingPayments={pendingPayments} groups={groups} badges={badges} canSettings={canSettings} canKeuangan={canKeuangan}
          />
        </Suspense>
        <div className="flex gap-4 md:gap-5">
          {/* Rail ikon: lebar 44px, melebar menjadi 230px (melayang di atas konten) saat di-hover */}
          <div className="relative hidden w-11 shrink-0 lg:block">
            <aside className="group/rail sticky top-[4.25rem] z-30 h-[calc(100vh-4.75rem)] w-11 overflow-hidden rounded-md transition-[width,background,box-shadow,padding] duration-200 hover:w-[230px] hover:bg-white/90 hover:p-2 hover:shadow-soft hover:backdrop-blur">
              <Sidebar groups={groups} badges={badges} canSettings={canSettings} canKeuangan={canKeuangan} />
            </aside>
          </div>
          <main className="min-w-0 flex-1 pb-6">
            {maintenance.enabled && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
                <span><b>Mode maintenance aktif</b> — Member Area sedang ditutup untuk member. Admin tetap bisa mengakses.</span>
                {canSettings && <Link href="/admin/settings?tab=maintenance" className="font-semibold underline">Atur maintenance</Link>}
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
