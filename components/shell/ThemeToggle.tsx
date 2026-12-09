"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "katsm_theme";

/** Tombol mode terang/gelap portal affiliate & admin. Class `app-dark` dipasang di <html>, dibersihkan saat keluar portal. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => { try { return localStorage.getItem(KEY) === "dark"; } catch { return false; } };
    const apply = () => { const d = read(); document.documentElement.classList.toggle("app-dark", d); setDark(d); };
    apply();
    window.addEventListener("katsm-theme", apply);
    return () => { window.removeEventListener("katsm-theme", apply); document.documentElement.classList.remove("app-dark"); };
  }, []);
  const toggle = () => {
    try { localStorage.setItem(KEY, dark ? "light" : "dark"); } catch { /* abaikan */ }
    window.dispatchEvent(new Event("katsm-theme"));
  };
  return (
    <button type="button" onClick={toggle} aria-label={dark ? "Mode terang" : "Mode gelap"} title={dark ? "Mode terang" : "Mode gelap"}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-ink-700 transition active:scale-95 hover:bg-slate-200 ${className}`}>
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
