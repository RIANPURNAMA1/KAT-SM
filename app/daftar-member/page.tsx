import { prisma } from "@/lib/db";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Daftar Member" };
export const dynamic = "force-dynamic";

export default async function DaftarAffiliatePage() {
  const terms = (await prisma.setting.findUnique({ where: { key: "affiliate_terms" } }))?.value
    ?? "Dengan mendaftar, saya menyetujui syarat & ketentuan Member Area.";
  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-6 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-[60px] w-auto max-w-full" />
        </div>
        <div className="rounded-md border border-slate-200/70 bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pendaftaran</h1>
          <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-slate-600">
            <p>Halaman ini <b className="font-semibold text-slate-800">khusus untuk member yang sudah bergabung di bisnis Enagic</b>.</p>
            <p>Dengan mendaftar, Anda masuk ke ekosistem <b className="font-semibold text-slate-800">KAT-SM (Komunitas Amazing Truehealth - Sukses Mendunia)</b>, yang menyediakan website funnel dan perangkat digital lain untuk mendukung bisnis Anda.</p>
            <p className="rounded-xl border border-slate-200/70 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">Sistem ini dikelola oleh <b className="font-semibold text-slate-700">Digital Support System Sukses Mendunia</b> dan bukan layanan resmi dari Enagic. Setelah akun dibuat, pendaftaran Anda akan diverifikasi oleh admin.</p>
          </div>
          <div className="mt-6"><RegisterForm terms={terms} /></div>
        </div>
        <p className="mt-6 whitespace-nowrap text-center text-slate-400" style={{ fontSize: "clamp(8.5px, 2.6vw, 12px)" }}>© {new Date().getFullYear()} DSS SM · Digital Support System - Member Sukses Mendunia</p>
      </div>
    </div>
  );
}
