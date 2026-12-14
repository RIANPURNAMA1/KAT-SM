/** Kerangka halaman publik (tiket, landing page) — tanpa shell admin. */
export function PublicShell({ children, hideHeader }: { children: React.ReactNode; hideHeader?: boolean }) {
  return (
    <div className="min-h-screen bg-canvas">
      {!hideHeader && (
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-10 w-auto max-w-full sm:h-11" />
        </div>
      </header>
      )}
      <main className={`mx-auto max-w-5xl px-4 ${hideHeader ? "py-5 sm:py-8" : "py-8"}`}>{children}</main>
      <footer className="py-8 text-center text-xs text-slate-400">© {new Date().getFullYear()} DSS SM · Digital Support System Sukses Mendunia</footer>
    </div>
  );
}
