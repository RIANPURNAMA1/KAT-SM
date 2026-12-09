"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, BellRing, CheckCircle2, Loader2, Send, Smartphone } from "lucide-react";
import { INFO_TEMPLATE, type JenisTemplate } from "@/lib/bdk-ui/wa-template";
import EditorPesan from "./EditorPesan";

type WaStatus = "disconnected" | "connecting" | "qr" | "connected";

type Resp = {
  status: WaStatus;
  qr: string | null;
  number: string | null;
  connectedAt: string | null;
  lastError: string | null;
  hasSession: boolean;
  settings: {
    enabled: boolean;
    numbers: string[];
    pesanPeserta: string;
    pesanLunas: string;
    pesanHabis: string;
  };
};

type Message = { type: "success" | "error"; text: string };
type Tab = "koneksi" | "notifikasi";

const JENIS_PESAN: JenisTemplate[] = ["pendaftaran", "lunas", "habis"];

const dariSettings = (st: Resp["settings"]): Record<JenisTemplate, string> => ({
  pendaftaran: st.pesanPeserta ?? "",
  lunas: st.pesanLunas ?? "",
  habis: st.pesanHabis ?? "",
});

const card = "rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70";
const textareaCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-slate-50 disabled:text-slate-400";
const labelCls = "mb-1 block text-xs font-semibold text-slate-600";
const btnPrimary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-[#00438a] disabled:cursor-not-allowed disabled:opacity-60";
const btnGhost =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";
const btnDanger =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";

const STATUS_LABEL: Record<WaStatus, string> = {
  disconnected: "Belum terhubung",
  connecting: "Menghubungkan...",
  qr: "Menunggu scan QR",
  connected: "Terhubung",
};

export default function NotifikasiWA() {
  const router = useRouter();
  const [wa, setWa] = useState<Resp | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState<"connect" | "disconnect" | "save" | "test" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [tab, setTab] = useState<Tab>("koneksi");

  const [enabled, setEnabled] = useState(false);
  const [numbersText, setNumbersText] = useState("");
  const [nilaiPesan, setNilaiPesan] = useState<Record<JenisTemplate, string>>({
    pendaftaran: "",
    lunas: "",
    habis: "",
  });
  const [jenisPesan, setJenisPesan] = useState<JenisTemplate>("pendaftaran");
  const formInit = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/bdk/admin/whatsapp", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/admin/bdk/login");
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat status WhatsApp.");
      const json = (await res.json()) as Resp;
      setWa(json);
      setLoadError("");
      // isi form dari server sekali saja, supaya ketikan admin tidak tertimpa polling
      if (!formInit.current) {
        formInit.current = true;
        setEnabled(json.settings.enabled);
        setNumbersText(json.settings.numbers.join("\n"));
        setNilaiPesan(dariSettings(json.settings));
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Gagal memuat status.");
    }
  }, [router]);

  // Polling status (QR berganti & status berubah otomatis)
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 2500);
    return () => clearInterval(t);
  }, [refresh]);

  // Pesan sukses hilang sendiri; pesan gagal tetap sampai ditutup.
  useEffect(() => {
    if (message?.type !== "success") return;
    const t = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [message]);

  const status: WaStatus = wa?.status ?? "disconnected";
  const connected = status === "connected";
  // Kartu perangkat hanya tampil jika ada koneksi/sesi/error; setelah Hapus hilang.
  const hasDevice = status !== "disconnected" || !!wa?.hasSession || !!wa?.lastError;

  function numbersList() {
    return numbersText
      .split(/[\n,;]+/)
      .map((n) => n.trim())
      .filter(Boolean);
  }

  async function act(action: "connect" | "disconnect") {
    if (
      action === "disconnect" &&
      !confirm("Hapus sesi WhatsApp? Notifikasi akan dimatikan dan Anda perlu scan QR lagi untuk menyambung.")
    )
      return;
    setMessage(null);
    setBusy(action);
    try {
      const res = await fetch("/api/bdk/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Aksi gagal. Coba lagi.");
      if (action === "disconnect") setEnabled(false);
      await refresh();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Aksi gagal." });
    } finally {
      setBusy(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setBusy("save");
    try {
      const res = await fetch("/api/bdk/admin/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          numbers: numbersList(),
          pesanPeserta: nilaiPesan.pendaftaran,
          pesanLunas: nilaiPesan.lunas,
          pesanHabis: nilaiPesan.habis,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan.");
      setNumbersText((json.settings.numbers as string[]).join("\n"));
      setNilaiPesan(dariSettings(json.settings));
      setMessage({ type: "success", text: "Pengaturan notifikasi disimpan." });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setMessage(null);
    setBusy("test");
    try {
      const res = await fetch("/api/bdk/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", numbers: numbersList() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Pesan tes gagal.");
      setMessage({ type: "success", text: "Pesan tes terkirim. Cek WhatsApp di nomor tujuan." });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Pesan tes gagal." });
    } finally {
      setBusy(null);
    }
  }

  if (!wa && !loadError) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  const dotCls = connected
    ? "bg-emerald-500"
    : status === "disconnected"
      ? "bg-slate-300"
      : "animate-pulse bg-amber-400";
  const badgeCls = connected
    ? "bg-emerald-50 text-emerald-700"
    : status === "disconnected"
      ? "bg-slate-100 text-slate-600"
      : "bg-amber-50 text-amber-700";

  const tabs: { key: Tab; label: string; icon: typeof Smartphone; info: string; ok: boolean }[] = [
    { key: "koneksi", label: "Koneksi WhatsApp", icon: Smartphone, info: STATUS_LABEL[status], ok: connected },
    { key: "notifikasi", label: "Notifikasi & pesan", icon: BellRing, info: enabled ? "Aktif" : "Nonaktif", ok: enabled },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header>
        <h2 className="text-base font-bold text-slate-900">Notifikasi WhatsApp</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Hubungkan WhatsApp admin, lalu atur nomor yang menerima pemberitahuan pendaftar baru dan bukti
          pembayaran masuk.
        </p>
      </header>

      {loadError && (
        <div role="alert" className="flex items-start gap-2 rounded-md bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {loadError}
        </div>
      )}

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
      <div role="tablist" aria-label="Bagian notifikasi" className="flex gap-1 overflow-x-auto rounded-md bg-slate-100 p-1">
        {tabs.map((t) => {
          const aktif = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(t.key)}
              className={`flex min-w-fit flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                aktif ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  t.ok ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                }`}
              >
                {t.info}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- Tab: Koneksi ---------- */}
      {tab === "koneksi" && (
        <section className={card}>
          <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Hubungkan WhatsApp</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Nomor ini yang mengirim semua notifikasi. Disarankan memakai nomor khusus.
              </p>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${connected ? "text-emerald-600" : "text-slate-500"}`}>
              <span className={`h-2 w-2 rounded-full ${dotCls}`} />
              {STATUS_LABEL[status]}
            </span>
          </header>

          <div className="space-y-3 p-4">
            {wa?.lastError && !connected && (
              <div role="alert" className="flex items-start gap-2 rounded-md bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {wa.lastError}
              </div>
            )}

            {!hasDevice ? (
              <div className="flex flex-col items-center gap-3 rounded-md border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Belum ada perangkat WhatsApp</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Klik Hubungkan, lalu scan QR dari WhatsApp di HP pengirim notifikasi.
                  </p>
                </div>
                <button onClick={() => act("connect")} disabled={busy !== null} className={btnPrimary}>
                  {busy === "connect" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {busy === "connect" ? "Memproses..." : "Hubungkan"}
                </button>
              </div>
            ) : (
              <div className="rounded-md ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div className="min-w-[10rem] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">Admin Pendaftaran</p>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}>
                        {STATUS_LABEL[status]}
                      </span>
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
                        Default
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Nomor: <b className="text-slate-700">{wa?.number ? `+${wa.number}` : "-"}</b>
                      <span className="mx-1.5 text-slate-300">|</span>
                      Terakhir connect:{" "}
                      <b className="text-slate-700">
                        {wa?.connectedAt
                          ? new Date(wa.connectedAt).toLocaleString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-"}
                      </b>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {status === "disconnected" && (
                      <button onClick={() => act("connect")} disabled={busy !== null} className={btnPrimary}>
                        {busy === "connect" ? "Memproses..." : "Hubungkan"}
                      </button>
                    )}
                    {connected && (
                      <button onClick={sendTest} disabled={busy !== null} className={btnGhost}>
                        {busy === "test" ? "Mengirim..." : "Uji kirim"}
                      </button>
                    )}
                    <button onClick={() => act("disconnect")} disabled={busy !== null} className={btnDanger}>
                      {busy === "disconnect" ? "Memproses..." : connected ? "Logout" : "Hapus"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {status === "connecting" && (
              <p className="text-xs text-slate-500">
                Menyiapkan koneksi... Jika terlalu lama, klik <b>Hapus</b> lalu Hubungkan lagi.
              </p>
            )}

            {status === "qr" && wa?.qr && (
              <div className="flex flex-col items-center gap-4 rounded-md bg-slate-50 p-4 sm:flex-row sm:items-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wa.qr}
                  alt="QR WhatsApp"
                  className="h-44 w-44 shrink-0 rounded-md border border-slate-200 bg-white"
                />
                <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
                  <li>Buka WhatsApp di HP.</li>
                  <li>
                    Ketuk <b>Menu (⋮)</b> atau <b>Pengaturan</b> &rarr; <b>Perangkat tertaut</b>.
                  </li>
                  <li>
                    Ketuk <b>Tautkan perangkat</b>, lalu arahkan kamera ke QR ini.
                  </li>
                  <li className="text-xs text-slate-400">QR diperbarui otomatis. Jika kedaluwarsa, klik Hubungkan lagi.</li>
                </ol>
              </div>
            )}

            {connected && (
              <div className="rounded-md bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 ring-1 ring-emerald-200">
                Koneksi tersimpan di server dan pulih otomatis jika server restart.
              </div>
            )}
            {connected && !wa?.settings.enabled && (
              <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  WhatsApp sudah terhubung, tetapi notifikasi masih <b>nonaktif</b>. Buka tab{" "}
                  <button type="button" onClick={() => setTab("notifikasi")} className="font-semibold underline">
                    Notifikasi &amp; pesan
                  </button>
                  , centang &quot;Kirim notifikasi&quot;, isi nomor tujuan, lalu klik <b>Simpan</b>.
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------- Tab: Notifikasi & pesan ---------- */}
      {tab === "notifikasi" && (
        <div className="space-y-4">
          <section className={`${card} ${connected ? "" : "opacity-70"}`}>
            <header className="border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Notifikasi masuk</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {connected
                  ? "Atur siapa yang diberi tahu dan pesan yang diterima pendaftar."
                  : "Aktif setelah WhatsApp terhubung. Hubungkan dulu di tab Koneksi WhatsApp."}
              </p>
            </header>

            <form onSubmit={save} className="space-y-4 p-4">
              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md bg-slate-50 px-3.5 py-3">
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Kirim notifikasi pendaftar baru &amp; pembayaran masuk
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                    Pesan dikirim otomatis saat <b>1)</b> peserta menyelesaikan pendaftaran dan <b>2)</b> peserta
                    mengunggah bukti pembayaran.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={!connected}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600"
                />
              </label>

              <div>
                <label htmlFor="numbers" className={labelCls}>
                  Nomor tujuan admin
                </label>
                <textarea
                  id="numbers"
                  rows={3}
                  disabled={!connected}
                  value={numbersText}
                  onChange={(e) => setNumbersText(e.target.value)}
                  placeholder={"081234567890\n+6281298765432"}
                  className={textareaCls}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Satu nomor per baris, maksimal 5. Format 08xx atau +62xx diterima.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis pesan peserta">
                  {JENIS_PESAN.map((j) => (
                    <button
                      key={j}
                      type="button"
                      role="tab"
                      aria-selected={jenisPesan === j}
                      onClick={() => setJenisPesan(j)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        jenisPesan === j
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {INFO_TEMPLATE[j].judul}
                    </button>
                  ))}
                </div>
                <EditorPesan
                  key={jenisPesan}
                  jenis={jenisPesan}
                  nilai={nilaiPesan[jenisPesan]}
                  onChange={(v) => setNilaiPesan((prev) => ({ ...prev, [jenisPesan]: v }))}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={sendTest}
                  disabled={!connected || busy !== null}
                  className={btnGhost}
                >
                  {busy === "test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Kirim pesan tes
                </button>
                <button type="submit" disabled={!connected || busy !== null} className={btnPrimary}>
                  {busy === "save" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simpan
                </button>
              </div>
            </form>
          </section>

          <section className={card}>
            <header className="border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Contoh pesan yang diterima admin</h3>
            </header>
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <div className="rounded-md bg-slate-50 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand-600">
                  1. Saat pendaftar baru
                </p>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">{`*Pendaftar baru*
_17 Nov 2026, 10.46 WIB_

Nama: Rian Purnama
WhatsApp: +6282118364415 (https://wa.me/6282118364415)
Email: rian@example.com
Domisili: Jakarta Pusat, DKI Jakarta
Status: Karyawan
Ide bisnis: Sudah memiliki ide bisnis

Detail: https://domain-anda/admin/pendaftaran/12`}</pre>
              </div>
              <div className="rounded-md bg-slate-50 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-emerald-600">
                  2. Saat bukti pembayaran masuk
                </p>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">{`*Bukti pembayaran baru*
_17 Nov 2026, 11.20 WIB_

Nama: Rian Purnama
WhatsApp: +6282118364415 (https://wa.me/6282118364415)
Bank: BCA
Nama pengirim: RIAN PURNAMA
Jumlah: Rp99.000

Lihat bukti: https://domain-anda/api/bukti-bayar/xxx.jpg
Verifikasi: https://domain-anda/admin/pembayaran`}</pre>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
