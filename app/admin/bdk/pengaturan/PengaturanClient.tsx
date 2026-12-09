"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Link2,
  Loader2,
  Save,
} from "lucide-react";
import type { Rekening } from "@/lib/bdk-ui/pembayaran-konstanta";

type Settings = {
  umum: string;
  grupKonsultasi: string;
  rekening: Rekening;
  harga: string;
};
type Message = { type: "success" | "error"; text: string };
type Tab = "grup" | "pembayaran";

const inputCls =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
const labelCls = "mb-1 block text-xs font-semibold text-slate-600";
const hintCls = "mt-1 text-[11px] leading-5 text-slate-500";
const card = "overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70";
const cardHead = "flex items-center gap-3 border-b border-slate-100 px-4 py-3";
const iconBox = "grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600";

const rekeningKosong: Rekening = {
  bankNama: "",
  bankNo: "",
  bankAtasNama: "",
};

export default function PengaturanGrup() {
  const router = useRouter();
  const [form, setForm] = useState<Settings>({
    umum: "",
    grupKonsultasi: "",
    rekening: rekeningKosong,
    harga: "",
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [tab, setTab] = useState<Tab>("grup");

  useEffect(() => {
    let active = true;
    fetch("/api/bdk/admin/pengaturan")
      .then((res) => {
        if (res.status === 401) {
          router.replace("/admin/bdk/login");
          throw new Error("Sesi berakhir. Silakan login kembali.");
        }
        if (!res.ok) throw new Error("Gagal memuat pengaturan.");
        return res.json();
      })
      .then((json: { data: Partial<Settings> }) => {
        if (!active) return;
        setForm({
          umum: json.data.umum ?? "",
          grupKonsultasi: json.data.grupKonsultasi ?? "",
          rekening: { ...rekeningKosong, ...(json.data.rekening ?? {}) },
          harga: String((json.data as { harga?: number }).harga ?? ""),
        });
      })
      .catch((err) => {
        if (active)
          setLoadError(err instanceof Error ? err.message : "Gagal memuat pengaturan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  // Pesan sukses hilang sendiri; pesan gagal tetap sampai ditutup.
  useEffect(() => {
    if (message?.type !== "success") return;
    const t = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [message]);

  function setRek(field: keyof Rekening, value: string) {
    setForm((prev) => ({ ...prev, rekening: { ...prev.rekening, [field]: value } }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const res = await fetch("/api/bdk/admin/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          umum: form.umum.trim(),
          grupKonsultasi: form.grupKonsultasi.trim(),
          rekening: form.rekening,
          harga: Number(form.harga.replace(/\D/g, "")),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.replace("/admin/bdk/login");
        return;
      }
      if (!res.ok || !json.success)
        throw new Error(json.error || "Gagal menyimpan pengaturan.");
      setMessage({ type: "success", text: "Pengaturan berhasil disimpan." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto flex max-w-5xl items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        {loadError}
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: typeof Link2 }[] = [
    { key: "grup", label: "Grup WhatsApp", icon: Link2 },
    { key: "pembayaran", label: "Harga & Rekening", icon: CreditCard },
  ];

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-4">
      <header>
        <h2 className="text-base font-bold text-slate-900">Pengaturan Peserta</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Link grup WhatsApp, harga aktivasi, dan rekening tujuan pembayaran. Satu tombol simpan
          untuk semua bagian.
        </p>
      </header>

      {message && (
        <div
          role={message.type === "success" ? "status" : "alert"}
          className={`sticky top-2 z-30 flex items-start gap-2 rounded-md px-3.5 py-2.5 text-sm font-medium shadow-sm ring-1 ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-red-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="shrink-0 text-xs font-semibold opacity-60 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tab */}
      <div role="tablist" aria-label="Bagian pengaturan" className="flex gap-1 rounded-md bg-slate-100 p-1">
        {tabs.map((t) => {
          const aktif = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(t.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                aktif ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ---------- Tab: Grup WhatsApp ---------- */}
      {tab === "grup" && (
        <section className={card}>
          <div className={cardHead}>
            <span className={iconBox}>
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Grup WhatsApp</h3>
              <p className="text-[11px] text-slate-500">Link yang tampil di ruang member peserta.</p>
            </div>
          </div>
          <div className="grid gap-4 p-4 md:grid-cols-2">
            <div>
              <label htmlFor="grup-umum" className={labelCls}>
                Grup Korea Bisnis Klub
              </label>
              <input
                id="grup-umum"
                type="url"
                value={form.umum}
                onChange={(e) => setForm({ ...form, umum: e.target.value })}
                placeholder="https://chat.whatsapp.com/XXXXXXXX"
                className={inputCls}
              />
              <p className={hintCls}>Berlaku untuk semua peserta, tanpa pembagian wilayah.</p>
            </div>
            <div>
              <label htmlFor="grup-konsultasi" className={labelCls}>
                Grup Business Presentation Online
              </label>
              <input
                id="grup-konsultasi"
                type="url"
                value={form.grupKonsultasi}
                onChange={(e) => setForm({ ...form, grupKonsultasi: e.target.value })}
                placeholder="https://chat.whatsapp.com/XXXXXXXX"
                className={inputCls}
              />
              <p className={hintCls}>
                Muncul di dashboard peserta setelah akun aktif (pembayaran terverifikasi).
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ---------- Tab: Harga & Rekening ---------- */}
      {tab === "pembayaran" && (
        <div className="space-y-4">
          <section className={card}>
            <div className={cardHead}>
              <span className={iconBox}>
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Harga aktivasi</h3>
                <p className="text-[11px] text-slate-500">
                  Nominal transfer = harga + kode unik 2 digit.
                </p>
              </div>
            </div>
            <div className="p-4">
              <label className={labelCls} htmlFor="harga">
                Harga (Rp)
              </label>
              <input
                id="harga"
                inputMode="numeric"
                className={`${inputCls} sm:max-w-xs`}
                value={form.harga ? Number(form.harga.replace(/\D/g, "")).toLocaleString("id-ID") : ""}
                placeholder="99.000"
                onChange={(e) => setForm((prev) => ({ ...prev, harga: e.target.value.replace(/\D/g, "") }))}
              />
              <p className={hintCls}>
                Berlaku untuk pendaftar berikutnya dan yang belum mengirim bukti. Bukti yang sudah
                dikirim tetap memakai nominal saat dikirim.
              </p>
            </div>
          </section>

          <section className={card}>
            <div className={cardHead}>
              <span className={iconBox}>
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Rekening bank</h3>
                <p className="text-[11px] text-slate-500">
                  Tampil di halaman checkout sebelum peserta mengunggah bukti.
                </p>
              </div>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-3">
              <div>
                <label className={labelCls} htmlFor="bank-nama">
                  Nama bank
                </label>
                <input
                  id="bank-nama"
                  className={inputCls}
                  value={form.rekening.bankNama}
                  placeholder="BCA"
                  onChange={(e) => setRek("bankNama", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="bank-no">
                  Nomor rekening
                </label>
                <input
                  id="bank-no"
                  inputMode="numeric"
                  className={inputCls}
                  value={form.rekening.bankNo}
                  placeholder="1234567890"
                  onChange={(e) => setRek("bankNo", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="bank-atas">
                  Atas nama
                </label>
                <input
                  id="bank-atas"
                  className={inputCls}
                  value={form.rekening.bankAtasNama}
                  placeholder="Nama pemilik rekening"
                  onChange={(e) => setRek("bankAtasNama", e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Simpan: menempel di bawah supaya selalu terjangkau */}
      <div className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-md bg-white/90 px-4 py-3 shadow-md ring-1 ring-slate-200/80 backdrop-blur">
        <p className="text-xs text-slate-500">Perubahan di semua tab disimpan sekaligus.</p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-[#00438a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>
    </form>
  );
}
