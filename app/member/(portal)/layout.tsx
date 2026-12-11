import { redirect } from "next/navigation";
import localFont from "next/font/local";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { SplashScreen } from "@/components/affiliate/SplashScreen";
import { PendingScreen } from "@/components/affiliate/PendingScreen";
import { AffiliateBottomNav, AffiliateRail, AffiliateTopbar } from "../AffiliateNav";

// Cal Sans hanya punya 1 bobot; rentang 400-800 mencegah browser membuat faux-bold
const calSans = localFont({ src: "../../fonts/CalSans-Regular.woff2", weight: "400 800", display: "swap" });

export const dynamic = "force-dynamic";

export default async function AffiliatePortalLayout({ children }: { children: React.ReactNode }) {
  const aff = await getCurrentAffiliate();
  if (!aff) redirect("/login?next=/member");
  // Belum disetujui: hanya halaman status (tanpa menu), semua halaman portal lain tidak bisa diakses.
  if (aff.status !== "APPROVED") return <PendingScreen name={aff.name} status={aff.status} reason={aff.statusReason} />;
  const rows = await prisma.setting.findMany({ where: { key: { in: ["affiliate_eform_url", "affiliate_rank_url"] } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const safe = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : "");
  return (
    <div className="app-backdrop min-h-screen p-0 font-sans" style={{ "--font-sans": calSans.style.fontFamily, "--font-inter": calSans.style.fontFamily } as React.CSSProperties}>
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("katsm_theme")==="dark")document.documentElement.classList.add("app-dark")}catch(e){}` }} />
      <SplashScreen />
      <div className="app-frame min-h-screen rounded-none border-0 px-4 pb-3 pt-[4.75rem] shadow-none max-lg:!bg-[#F3F5F9] lg:px-2 lg:pt-[4.25rem]">
        <AffiliateTopbar name={aff.name} code={aff.code} enagicId={aff.enagicId} photoUrl={aff.photoUrl} />
        <div className="flex gap-4 md:gap-5">
          {/* Rail ikon: 44px, melebar menjadi 230px saat di-hover */}
          <div className="relative hidden w-11 shrink-0 lg:block">
            <aside className="group/rail sticky top-[4.25rem] z-30 h-[calc(100vh-4.75rem)] w-11 overflow-hidden rounded-md transition-[width,background,box-shadow,padding] duration-200 hover:w-[230px] hover:bg-white/90 hover:p-2 hover:shadow-soft hover:backdrop-blur">
              <AffiliateRail />
            </aside>
          </div>
          <main className="page-in min-w-0 flex-1 pb-32 max-lg:[&_.rounded-md]:rounded-2xl max-lg:[&_[data-card]]:!rounded-3xl max-lg:[&_[data-card]]:!bg-white lg:pb-6">{children}</main>
        </div>
        <AffiliateBottomNav eformUrl={safe(s.affiliate_eform_url)} rankUrl={safe(s.affiliate_rank_url)} />
      </div>
    </div>
  );
}
