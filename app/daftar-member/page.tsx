import { prisma } from "@/lib/db";
import { Logo } from "@/components/shell/Logo";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Daftar Member" };
export const dynamic = "force-dynamic";

export default async function DaftarAffiliatePage() {
  const terms = (await prisma.setting.findUnique({ where: { key: "affiliate_terms" } }))?.value
    ?? "Dengan mendaftar, saya menyetujui syarat & ketentuan Member Area.";
  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="rounded-md border border-slate-200/70 bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pendaftaran</h1>
          <p className="mt-1 text-sm text-slate-500">
            Bergabung sebagai member untuk mengakses program BDK &amp; AJS. Buat akun Anda sekarang, lalu pendaftaran akan diverifikasi oleh admin.
          </p>
          <div className="mt-6"><RegisterForm terms={terms} /></div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">© {new Date().getFullYear()} DSS SM · Digital Support System - Member Sukses Mendunia</p>
      </div>
    </div>
  );
}
