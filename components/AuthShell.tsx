
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="app-backdrop grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-[60px] w-auto max-w-full" />
        </div>
        <div className="app-frame rounded-md border border-white/70 p-8 shadow-soft">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 whitespace-nowrap text-center text-ink-500" style={{ fontSize: "clamp(8.5px, 2.6vw, 12px)" }}>© {new Date().getFullYear()} DSS SM · Digital Support System - Member Sukses Mendunia</p>
      </div>
    </div>
  );
}
