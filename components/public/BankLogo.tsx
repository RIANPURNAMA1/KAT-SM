"use client";

import { useEffect, useState } from "react";

type Brand = { bg: string; fg: string; text: string; italic?: boolean };
const BRANDS: Record<string, Brand> = {
  bca: { bg: "#0066AE", fg: "#fff", text: "BCA" },
  mandiri: { bg: "#003D79", fg: "#FCB314", text: "mandiri" },
  bni: { bg: "#F15A22", fg: "#fff", text: "BNI" },
  bri: { bg: "#00529C", fg: "#fff", text: "BRI" },
  bsi: { bg: "#00A39D", fg: "#fff", text: "BSI" },
  cimb: { bg: "#7A0019", fg: "#fff", text: "CIMB" },
  permata: { bg: "#006B3F", fg: "#fff", text: "permata" },
  danamon: { bg: "#F58220", fg: "#fff", text: "Danamon" },
  ocbc: { bg: "#E60012", fg: "#fff", text: "OCBC" },
  maybank: { bg: "#FFC72C", fg: "#000", text: "Maybank" },
  panin: { bg: "#0054A6", fg: "#fff", text: "PANIN" },
  btn: { bg: "#FFC20E", fg: "#00529C", text: "BTN" },
  jago: { bg: "#FFB400", fg: "#222", text: "jago" },
  seabank: { bg: "#FF5B00", fg: "#fff", text: "SeaBank" },
  jenius: { bg: "#00A0DF", fg: "#fff", text: "Jenius" },
  blu: { bg: "#0A5CD5", fg: "#fff", text: "blu" },
  gopay: { bg: "#00AED6", fg: "#fff", text: "GoPay" },
  ovo: { bg: "#4C2A86", fg: "#fff", text: "OVO" },
  dana: { bg: "#118EEA", fg: "#fff", text: "DANA" },
  shopeepay: { bg: "#EE4D2D", fg: "#fff", text: "ShopeePay" },
  linkaja: { bg: "#E82529", fg: "#fff", text: "LinkAja" },
};

const keyOf = (bank: string) => {
  const k = bank.toLowerCase().replace(/[^a-z0-9]/g, "");
  return Object.keys(BRANDS).find((b) => k === b || k.startsWith(b)) ?? k;
};

/**
 * Logo bank/e-wallet. Bila ada berkas `public/banks/<nama>.svg|png|webp` (mis. bca.svg) dipakai sebagai logo resmi;
 * jika tidak ada, tampil lencana bermerek (warna & nama bank).
 */
export function BankLogo({ bank, className = "" }: { bank: string; className?: string }) {
  const key = keyOf(bank);
  // Lencana tampil lebih dulu; file logo hanya dipakai setelah terbukti ada (tanpa ikon gambar rusak).
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!key) return;
    let live = true;
    const tryLoad = (exts: string[]) => {
      const e = exts[0];
      if (!e) return;
      const img = new window.Image();
      img.onload = () => live && setSrc(`/banks/${key}.${e}`);
      img.onerror = () => tryLoad(exts.slice(1));
      img.src = `/banks/${key}.${e}`;
    };
    tryLoad(["svg", "png", "webp"]);
    return () => { live = false; };
  }, [key]);
  const brand = BRANDS[key];
  const box = `grid h-11 w-[72px] shrink-0 place-items-center overflow-hidden rounded-md ${className}`;
  if (src) {
    return (
      <span className={`${box} border border-slate-200 bg-white p-1.5`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={bank} className="max-h-full max-w-full object-contain" />
      </span>
    );
  }
  if (brand) {
    return <span className={`${box} px-1 text-center text-[13px] font-extrabold leading-none tracking-tight`} style={{ background: brand.bg, color: brand.fg }}>{brand.text}</span>;
  }
  return <span className={`${box} bg-primary/10 px-1 text-center text-xs font-bold text-primary`}>{bank || "Bank"}</span>;
}
