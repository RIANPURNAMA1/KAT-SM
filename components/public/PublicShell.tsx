import { Logo } from "@/components/shell/Logo";

/** Kerangka halaman publik (tiket, landing page) — tanpa shell admin. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3"><Logo /></div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      <footer className="py-8 text-center text-xs text-slate-400">© {new Date().getFullYear()} KAT SM</footer>
    </div>
  );
}
