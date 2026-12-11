import { Clock, PauseCircle, XCircle } from "lucide-react";

const VIEW = {
  PENDING: { icon: Clock, tone: "bg-amber-50 text-amber-500", title: "Menunggu verifikasi admin", text: "Pendaftaran Anda sudah kami terima dan sedang diverifikasi oleh Tim DSS Sukses Mendunia. Dashboard akan aktif setelah pendaftaran disetujui." },
  REJECTED: { icon: XCircle, tone: "bg-rose-50 text-rose-500", title: "Pendaftaran ditolak", text: "Mohon maaf, pendaftaran Anda belum dapat disetujui." },
  SUSPENDED: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500", title: "Akun ditangguhkan", text: "Akun member Anda sedang ditangguhkan. Hubungi admin untuk informasi lebih lanjut." },
  INACTIVE: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500", title: "Akun tidak aktif", text: "Akun member Anda tidak aktif. Hubungi admin untuk informasi lebih lanjut." },
} as const;

/** Satu-satunya halaman yang bisa dilihat affiliate yang belum disetujui (tanpa menu & halaman lain). */
export function PendingScreen({ name, status, reason }: { name: string; status: string; reason: string | null }) {
  const v = VIEW[status as keyof typeof VIEW] ?? VIEW.PENDING;
  const Icon = v.icon;
  return (
    <div className="app-backdrop grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-[60px] w-auto max-w-full" />
        </div>
        <div className="rounded-3xl border border-slate-200/70 bg-white p-8 text-center shadow-card">
          <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${v.tone}`}><Icon className="h-8 w-8" /></span>
          <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">{v.title}</h1>
          <p className="mt-2 text-sm text-slate-500">Halo, {name}. {v.text}</p>
          {reason && <p className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3 text-left text-xs text-slate-600">Catatan admin: {reason}</p>}
          <form action="/api/auth/affiliate-logout" method="post" className="mt-6">
            <button type="submit" className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-slate-600 hover:bg-slate-50">Keluar</button>
          </form>
        </div>
      </div>
    </div>
  );
}
