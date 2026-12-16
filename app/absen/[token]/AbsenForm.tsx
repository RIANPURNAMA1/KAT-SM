"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertCircle, Check, CheckCircle2, Loader2, Mail, Phone } from "lucide-react";
import type { PesertaCheckin } from "@/lib/services/checkin";
import { cariPesertaAction, konfirmasiHadirAction, type CariHasil } from "./actions";

type Cara = "email" | "wa";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const formatValid = (cara: Cara, v: string) => (cara === "email" ? EMAIL_RE.test(v.replace(/\s+/g, "")) : v.replace(/\D/g, "").length >= 9);
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

/** Form absensi: isi email (atau WhatsApp) → cocok → cek data → konfirmasi kehadiran. */
export function AbsenForm({ token }: { token: string }) {
  const [cara, setCara] = useState<Cara>("email");
  const [nilai, setNilai] = useState("");
  const [cek, setCek] = useState<CariHasil | null>(null);
  const [memeriksa, setMemeriksa] = useState(false);
  const [pilih, setPilih] = useState<number | null>(null);
  const [selesai, setSelesai] = useState<{ name: string; attendedAt: string; sudah: boolean; ticketCode: string | null } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const urut = useRef(0);
  const kunci = `katsm_absen_${token}`;

  // Satu HP satu absen: bila HP ini sudah absen di event ini, langsung tampilkan bukti hadirnya (tidak bisa absen titip).
  useEffect(() => {
    try { const v = localStorage.getItem(kunci); if (v) setSelesai({ ...JSON.parse(v), sudah: true }); } catch { /* abaikan */ }
  }, [kunci]);

  // Cek otomatis setelah berhenti mengetik (format harus sudah benar).
  useEffect(() => {
    setGalat(null);
    if (!formatValid(cara, nilai)) { setCek(null); setPilih(null); return; }
    const n = ++urut.current;
    setMemeriksa(true);
    const t = setTimeout(async () => {
      const r = await cariPesertaAction(token, cara, nilai);
      if (n !== urut.current) return; // ada ketikan lebih baru
      setMemeriksa(false);
      setCek(r);
      setPilih(r.ok && r.peserta.length === 1 ? r.peserta[0].id : null);
    }, 550);
    return () => clearTimeout(t);
  }, [cara, nilai, token]);

  const peserta = cek?.ok ? cek.peserta : [];
  const terpilih = peserta.find((p) => p.id === pilih) ?? null;
  const tone = memeriksa || !cek ? "idle" : cek.ok ? "ok" : cek.kode === "menunggu_bayar" ? "warn" : cek.kode === "format" ? "idle" : "err";

  const konfirmasi = () => {
    if (!terpilih) return;
    setGalat(null);
    start(async () => {
      const r = await konfirmasiHadirAction(token, terpilih.id, cara, nilai);
      if (r.ok) {
        const data = { name: r.name, attendedAt: r.attendedAt, ticketCode: terpilih.ticketCode };
        try { localStorage.setItem(kunci, JSON.stringify(data)); } catch { /* abaikan */ }
        setSelesai({ ...data, sudah: r.sudah });
      }
      else setGalat(r.error);
    });
  };


  // ---------------------------------------------------------------- berhasil
  if (selesai) {
    return (
      <div className="rounded-3xl bg-white shadow-[0_20px_50px_-24px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5 p-6 text-center">
        <span className="absen-pop mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,.8)]">
          <Check className="h-8 w-8" strokeWidth={3} />
        </span>
        <p className="mt-4 text-lg font-bold text-ink">{selesai.sudah ? "Anda sudah tercatat hadir" : "Kehadiran tercatat"}</p>
        <p className="mt-1 text-sm text-ink-500">Terima kasih, <b className="font-semibold text-ink">{selesai.name}</b>.</p>
        <div className="mx-auto mt-4 grid max-w-xs grid-cols-2 divide-x divide-slate-100 rounded-xl bg-slate-50 py-3">
          <div><p className="text-[11px] text-ink-500">Jam hadir</p><p className="mt-0.5 font-semibold tabular-nums text-ink">{jam(selesai.attendedAt)} WIB</p></div>
          <div><p className="text-[11px] text-ink-500">Kode tiket</p><p className="mt-0.5 font-mono text-sm font-semibold text-ink">{selesai.ticketCode ?? "-"}</p></div>
        </div>
        <p className="mt-4 text-xs text-ink-500">Tunjukkan layar ini ke panitia bila diminta. Selamat mengikuti acara!</p>
      </div>
    );
  }

  // ---------------------------------------------------------------- form
  const border = { idle: "border-slate-200 focus-within:border-primary", ok: "border-emerald-500 ring-4 ring-emerald-500/15", warn: "border-amber-400 ring-4 ring-amber-400/15", err: "border-rose-400 ring-4 ring-rose-400/15" }[tone];
  const Ikon = cara === "email" ? Mail : Phone;

  return (
    <div className="rounded-3xl bg-white shadow-[0_20px_50px_-24px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5 p-5 sm:p-6">
      <p className="text-sm font-semibold text-ink">{cara === "email" ? "Masukkan email yang Anda pakai saat mendaftar" : "Masukkan nomor WhatsApp yang Anda pakai saat mendaftar"}</p>

      <label className={`mt-3 flex h-14 items-center gap-2.5 rounded-2xl border bg-white px-4 transition ${border}`}>
        <Ikon className={`h-4 w-4 shrink-0 ${tone === "ok" ? "text-emerald-600" : "text-slate-400"}`} />
        <input
          value={nilai}
          onChange={(e) => setNilai(e.target.value)}
          type={cara === "email" ? "email" : "tel"}
          inputMode={cara === "email" ? "email" : "tel"}
          autoComplete={cara === "email" ? "email" : "tel"}
          autoCapitalize="none"
          spellCheck={false}
          placeholder={cara === "email" ? "nama@email.com" : "08xxxxxxxxxx"}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-slate-400"
          aria-invalid={tone === "err"}
        />
        {memeriksa && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />}
        {!memeriksa && tone === "ok" && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />}
        {!memeriksa && (tone === "err" || tone === "warn") && <AlertCircle className={`h-5 w-5 shrink-0 ${tone === "warn" ? "text-amber-500" : "text-rose-500"}`} />}
      </label>

      {/* Pesan di bawah input */}
      {!memeriksa && cek && !cek.ok && cek.kode !== "format" && (
        <p className={`mt-2 text-[13px] ${tone === "warn" ? "text-amber-700" : "text-rose-600"}`}>{cek.error}</p>
      )}
      {!memeriksa && cek?.ok && <p className="mt-2 text-[13px] font-medium text-emerald-700">Data ditemukan. Periksa lalu konfirmasi kehadiran Anda.</p>}

      <button
        type="button"
        onClick={() => { setCara(cara === "email" ? "wa" : "email"); setNilai(""); setCek(null); }}
        className="mt-3 text-xs font-semibold text-primary hover:underline"
      >
        {cara === "email" ? "Tidak pakai email saat daftar? Pakai nomor WhatsApp" : "Pakai email saja"}
      </button>

      {/* Satu email bisa dipakai lebih dari satu pendaftaran */}
      {peserta.length > 1 && (
        <div className="mt-5">
          <p className="text-[13px] font-medium text-ink">Ada {peserta.length} pendaftaran dengan data ini. Pilih nama Anda:</p>
          <div className="mt-2 space-y-2">
            {peserta.map((p) => (
              <button key={p.id} type="button" onClick={() => setPilih(p.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${pilih === p.id ? "border-emerald-500 bg-emerald-50/60" : "border-slate-200 hover:border-slate-300"}`}>
                <span className="font-semibold text-ink">{p.name}</span>
                <span className="font-mono text-[11px] text-ink-500">{p.ticketCode ?? ""}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Data pendaftaran (versi aman) */}
      {terpilih && (
        <div className="absen-in mt-5 border-t border-slate-100 pt-5">
          <label className="block">
            <span className="text-[11px] font-medium text-ink-500">Nama lengkap (sesuai pendaftaran)</span>
            <span className="mt-1 flex h-11 items-center rounded-xl border border-emerald-500 bg-emerald-50/50 px-3.5 text-[15px] font-semibold text-ink">{terpilih.name}</span>
          </label>
          {/* Data lengkap sesuai form pendaftaran event */}
          <dl className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
            {[...terpilih.isian, ...(terpilih.ticketCode ? [{ label: "Kode tiket", value: terpilih.ticketCode, wide: false }] : [])].map((x) => (
              <div key={x.label} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] gap-3 px-3.5 py-2.5">
                <dt className="text-[12px] leading-snug text-ink-500">{x.label}</dt>
                <dd className={`whitespace-pre-line break-words text-[13.5px] leading-snug ${x.value ? "font-medium text-ink" : "italic text-slate-400"} ${x.label === "Kode tiket" ? "font-mono" : ""}`}>{x.value || "Tidak diisi"}</dd>
              </div>
            ))}
          </dl>

          {terpilih.status === "CANCELLED" ? (
            <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">Pendaftaran ini sudah dibatalkan. Silakan hubungi panitia.</p>
          ) : terpilih.status === "ATTENDED" ? (
            <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
              Anda sudah tercatat hadir{terpilih.attendedAt ? ` pukul ${jam(terpilih.attendedAt)} WIB` : ""}. Tidak perlu absen lagi.
            </p>
          ) : (
            <>
              <button type="button" onClick={konfirmasi} disabled={pending}
                className="mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(5,150,105,.9)] transition hover:bg-emerald-700 active:scale-[.99] disabled:opacity-70">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-5 w-5" strokeWidth={2.5} />}
                {pending ? "Mencatat..." : "Konfirmasi Kehadiran"}
              </button>
              <p className="mt-2 text-center text-[11px] text-ink-500">Data bukan milik Anda? Periksa lagi email yang diketik.</p>
            </>
          )}
          {galat && <p className="mt-3 text-center text-[13px] text-rose-600">{galat}</p>}
        </div>
      )}
    </div>
  );
}
