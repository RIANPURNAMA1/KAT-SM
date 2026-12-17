import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, ChevronRight, KeyRound, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { Card } from "@/components/ui";
import { NotifPendaftarSettings } from "@/components/affiliate/NotifPendaftarSettings";

export const metadata = { title: "Pengaturan" };
export const dynamic = "force-dynamic";

export default async function MemberSettingsPage() {
  const me = await getCurrentAffiliate();
  if (!me || me.status !== "APPROVED") redirect("/member");
  const a = await prisma.affiliate.findUniqueOrThrow({
    where: { id: me.id },
    select: { whatsapp: true, waNotifPendaftar: true, waNotifNonaktif: true },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">Pengaturan</h1>
        <p className="mt-1 text-[13px] text-ink-500 md:text-sm">Atur notifikasi dan preferensi akun member Anda.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-500">
            <Bell className="h-4 w-4" /> Notifikasi
          </h2>
          <Card className="overflow-hidden p-0">
            <NotifPendaftarSettings
              aktifAwal={a.waNotifPendaftar}
              nonaktifAwal={a.waNotifNonaktif ? a.waNotifNonaktif.split(",") : []}
              whatsapp={a.whatsapp}
            />
          </Card>
          <p className="px-1 text-xs text-ink-500">
            Nomor WhatsApp tujuan mengikuti data di{" "}
            <Link href="/member/profil" className="font-medium text-primary hover:underline">Profil Saya</Link>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-500">
            <UserRound className="h-4 w-4" /> Akun
          </h2>
          <Card className="divide-y divide-slate-100 overflow-hidden p-0">
            {[
              { href: "/member/profil", icon: UserRound, judul: "Data diri & foto", ket: "Nama, WhatsApp, alamat, foto profil" },
              { href: "/member/profil", icon: KeyRound, judul: "Ubah password", ket: "Ganti password login member" },
            ].map((r) => (
              <Link key={r.judul} href={r.href} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
                <r.icon className="h-4 w-4 shrink-0 text-ink-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{r.judul}</p>
                  <p className="text-xs text-ink-500">{r.ket}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}
