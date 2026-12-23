"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send, Smartphone } from "lucide-react";
import { Card, CardBody, CardHeader, Field, Textarea } from "@/components/ui";
import { AFF_EVENT_INFO, MEMBER_EVENT_INFO, MEMBER_WA_DEFAULTS, WA_DEFAULTS, type AffEvent, type MemberLeadEvent } from "@/lib/notif-template";
import { cn } from "@/lib/utils";

type WaStatus = "disconnected" | "connecting" | "qr" | "connected";
type Msgs = Record<AffEvent | "adminNew" | MemberLeadEvent, string>;
const DEFAULTS: Msgs = { ...WA_DEFAULTS, ...MEMBER_WA_DEFAULTS };
type Resp = {
  status: WaStatus; qr: string | null; number: string | null; connectedAt: string | null; lastError: string | null; hasSession: boolean;
  settings: { enabled: boolean; numbers: string[]; memberNotif: boolean; messages: Msgs; jeda: { min: number; max: number } };
};
type Msg = { type: "success" | "error"; text: string };

const STATUS_LABEL: Record<WaStatus, string> = { disconnected: "Belum terhubung", connecting: "Menghubungkan...", qr: "Menunggu scan QR", connected: "Terhubung" };
const btnPrimary = "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60";
const btnGhost = "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-ink-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";
const btnDanger = "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60";

export function WhatsappSettings({ editable }: { editable: boolean }) {
  const [wa, setWa] = useState<Resp | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState<"connect" | "disconnect" | "save" | "test" | null>(null);
  const [message, setMessage] = useState<Msg | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [numbersText, setNumbersText] = useState("");
  const [msgs, setMsgs] = useState<Msgs>({ ...DEFAULTS });
  const [memberNotif, setMemberNotif] = useState(true);
  const [testNumber, setTestNumber] = useState("");
  const [jeda, setJeda] = useState({ min: "10", max: "25" });
  const init = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/whatsapp", { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 403 ? "Anda tidak punya akses." : "Gagal memuat status WhatsApp.");
      const json = (await res.json()) as Resp;
      setWa(json); setLoadError("");
      if (!init.current) { // isi form dari server sekali saja agar ketikan tidak tertimpa polling
        init.current = true;
        setEnabled(json.settings.enabled); setNumbersText(json.settings.numbers.join("\n")); setMsgs(json.settings.messages); setMemberNotif(json.settings.memberNotif); setJeda({ min: String(json.settings.jeda.min), max: String(json.settings.jeda.max) });
      }
    } catch (e) { setLoadError(e instanceof Error ? e.message : "Gagal memuat status."); }
  }, []);

  useEffect(() => { void refresh(); const t = setInterval(refresh, 2500); return () => clearInterval(t); }, [refresh]);
  useEffect(() => {
    if (message?.type !== "success") return;
    const t = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [message]);

  const status: WaStatus = wa?.status ?? "disconnected";
  const connected = status === "connected";
  const hasDevice = status !== "disconnected" || !!wa?.hasSession || !!wa?.lastError;
  const numbers = () => numbersText.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean);

  async function call(method: "POST" | "PUT", body: unknown) {
    const res = await fetch("/api/admin/whatsapp", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) throw new Error(json.error || "Aksi gagal. Coba lagi.");
    return json;
  }
  async function act(action: "connect" | "disconnect") {
    if (action === "disconnect" && !confirm("Hapus sesi WhatsApp? Notifikasi akan dimatikan dan Anda perlu scan QR lagi untuk menyambung.")) return;
    setMessage(null); setBusy(action);
    try { await call("POST", { action }); if (action === "disconnect") setEnabled(false); await refresh(); }
    catch (e) { setMessage({ type: "error", text: e instanceof Error ? e.message : "Aksi gagal." }); }
    finally { setBusy(null); }
  }
  async function save() {
    setMessage(null); setBusy("save");
    try { await call("PUT", { enabled, numbers: numbers(), memberNotif, messages: msgs, jeda }); setMessage({ type: "success", text: "Pengaturan notifikasi disimpan." }); await refresh(); }
    catch (e) { setMessage({ type: "error", text: e instanceof Error ? e.message : "Gagal menyimpan." }); }
    finally { setBusy(null); }
  }
  async function test() {
    setMessage(null); setBusy("test");
    try { await call("POST", { action: "test", numbers: [testNumber] }); setMessage({ type: "success", text: "Pesan uji terkirim. Periksa WhatsApp tujuan." }); }
    catch (e) { setMessage({ type: "error", text: e instanceof Error ? e.message : "Gagal mengirim." }); }
    finally { setBusy(null); }
  }

  const events = Object.keys(AFF_EVENT_INFO) as AffEvent[];
  const memberEvents = Object.keys(MEMBER_EVENT_INFO) as MemberLeadEvent[];
  return (
    <div className="space-y-5">
      {loadError && <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{loadError}</div>}
      {message && (
        <div role="status" className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-sm", message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700")}>
          {message.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="flex-1">{message.text}</span>
          {message.type === "error" && <button type="button" onClick={() => setMessage(null)} className="text-xs font-semibold underline">Tutup</button>}
        </div>
      )}

      <Card>
        <CardHeader title="Koneksi WhatsApp" subtitle="Hubungkan nomor WhatsApp pengirim dengan scan QR (seperti WhatsApp Web). Cukup sekali; sesi tersimpan di server." />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold", connected ? "bg-emerald-50 text-emerald-700" : status === "disconnected" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700")}>
              {status === "connecting" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />} {STATUS_LABEL[status]}
            </span>
            {connected && wa?.number && <span className="text-sm text-slate-600">Nomor: <b className="text-ink">+{wa.number}</b></span>}
            {editable && (
              <div className="ml-auto flex gap-2">
                {!connected && status !== "qr" && status !== "connecting" && <button type="button" onClick={() => act("connect")} disabled={busy !== null} className={btnPrimary}>{busy === "connect" && <Loader2 className="h-4 w-4 animate-spin" />} Hubungkan</button>}
                {hasDevice && <button type="button" onClick={() => act("disconnect")} disabled={busy !== null} className={btnDanger}>Hapus sesi</button>}
              </div>
            )}
          </div>
          {status === "qr" && wa?.qr && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-center sm:flex-row sm:text-left">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wa.qr} alt="QR WhatsApp" className="h-56 w-56 rounded-xl border border-slate-100" />
              <ol className="space-y-1.5 text-sm text-slate-600">
                <li><b>1.</b> Buka WhatsApp di HP pengirim.</li>
                <li><b>2.</b> Menu <b>Perangkat tertaut</b> → <b>Tautkan perangkat</b>.</li>
                <li><b>3.</b> Arahkan kamera ke QR ini. QR diperbarui otomatis.</li>
              </ol>
            </div>
          )}
          {wa?.lastError && !connected && <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{wa.lastError}</p>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Pengaturan Notifikasi WhatsApp" subtitle="Pesan otomatis ke member saat pendaftaran, disetujui, atau ditolak, serta kabar ke admin untuk pendaftar baru." />
        <CardBody className="space-y-4">
          <fieldset disabled={!editable} className="space-y-4">
            <label className={cn("flex items-center gap-2 text-sm font-medium text-slate-700", !connected && "opacity-60")}>
              <input type="checkbox" checked={enabled} disabled={!connected} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              Aktifkan notifikasi WhatsApp {!connected && <span className="text-xs font-normal text-slate-400">(hubungkan WhatsApp dulu)</span>}
            </label>
            <Field label="Nomor admin" hint="Dikabari tiap ada pendaftar member baru. Satu nomor per baris, maksimal 5. Format 08xx atau 628xx.">
              <Textarea value={numbersText} onChange={(e) => setNumbersText(e.target.value)} placeholder={"08123456789\n08987654321"} className="min-h-[80px]" />
            </Field>
            <div>
              <p className="text-xs font-semibold text-ink-700">Jeda antar pesan (detik)</p>
              <div className="mt-1.5 grid max-w-sm grid-cols-2 gap-3">
                {([["min", "Paling cepat"], ["max", "Paling lama"]] as const).map(([k, l]) => (
                  <label key={k} className="text-xs text-slate-500">{l}
                    <input type="number" min={1} max={300} value={jeda[k]} onChange={(e) => setJeda((x) => ({ ...x, [k]: e.target.value }))} className="mt-1 h-10 w-full rounded-full border border-slate-200 bg-white px-3.5 text-sm text-ink outline-none focus:border-brand-500" />
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">Pesan otomatis dikirim bergantian dengan jeda acak di rentang ini. Makin lama makin aman, tetapi pesan sampai lebih lambat.</p>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold text-slate-900">Isi pesan</p>
              {events.map((e) => (
                <div key={e} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="text-sm font-semibold text-ink">{AFF_EVENT_INFO[e].judul} <span className="font-normal text-slate-400">· ke member</span></p>
                  <p className="mb-2 text-xs text-slate-500">{AFF_EVENT_INFO[e].kapan}</p>
                  <Textarea value={msgs[e]} onChange={(ev) => setMsgs((m) => ({ ...m, [e]: ev.target.value }))} maxLength={2000} className="min-h-[110px]" />
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    {AFF_EVENT_INFO[e].vars.map((v) => <span key={v.kode}><code className="rounded bg-white px-1 text-primary">{v.kode}</code> {v.arti}</span>)}
                    <button type="button" onClick={() => setMsgs((m) => ({ ...m, [e]: WA_DEFAULTS[e] }))} className="ml-auto font-medium text-primary hover:underline">Pakai bawaan</button>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <p className="text-sm font-semibold text-ink">Pendaftar baru <span className="font-normal text-slate-400">· ke nomor admin</span></p>
                <p className="mb-2 text-xs text-slate-500">Dikirim ke nomor admin di atas begitu ada yang mendaftar.</p>
                <Textarea value={msgs.adminNew} onChange={(ev) => setMsgs((m) => ({ ...m, adminNew: ev.target.value }))} maxLength={2000} className="min-h-[110px]" />
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  {["{nama}", "{whatsapp}", "{email}", "{link_admin}"].map((v) => <code key={v} className="rounded bg-white px-1 text-primary">{v}</code>)}
                  <button type="button" onClick={() => setMsgs((m) => ({ ...m, adminNew: WA_DEFAULTS.adminNew }))} className="ml-auto font-medium text-primary hover:underline">Pakai bawaan</button>
                </div>
              </div>
            </div>

            {/* Notifikasi pendaftar ke member pemilik link */}
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Notifikasi pendaftar ke member</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Member dikabari lewat WhatsApp setiap ada yang mendaftar program, event, atau memesan tiket lewat link promosinya.
                  Member bisa mematikannya sendiri di halaman Profil.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={memberNotif} onChange={(e) => setMemberNotif(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                Kirim notifikasi pendaftar ke member
              </label>
              <div className={cn("space-y-4", !memberNotif && "pointer-events-none opacity-50")}>
                {memberEvents.map((e) => (
                  <div key={e} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                    <p className="text-sm font-semibold text-ink">{MEMBER_EVENT_INFO[e].judul} <span className="font-normal text-slate-400">· ke member</span></p>
                    <p className="mb-2 text-xs text-slate-500">{MEMBER_EVENT_INFO[e].kapan}</p>
                    <Textarea value={msgs[e]} onChange={(ev) => setMsgs((m) => ({ ...m, [e]: ev.target.value }))} maxLength={2000} className="min-h-[150px]" />
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      {MEMBER_EVENT_INFO[e].vars.map((v) => <span key={v.kode}><code className="rounded bg-white px-1 text-primary">{v.kode}</code> {v.arti}</span>)}
                      <button type="button" onClick={() => setMsgs((m) => ({ ...m, [e]: MEMBER_WA_DEFAULTS[e] }))} className="ml-auto font-medium text-primary hover:underline">Pakai bawaan</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </fieldset>
          {editable && <div className="flex justify-end"><button type="button" onClick={save} disabled={busy !== null} className={btnPrimary}>{busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Simpan pengaturan</button></div>}
        </CardBody>
      </Card>

      {editable && (
        <Card>
          <CardHeader title="Kirim pesan uji" subtitle="Pastikan WhatsApp sudah terhubung, lalu kirim pesan uji ke satu nomor." />
          <CardBody>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Nomor tujuan" className="flex-1">
                <input value={testNumber} onChange={(e) => setTestNumber(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" className="h-10 w-full rounded-md border border-slate-200/80 bg-white px-3.5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary-100" />
              </Field>
              <button type="button" onClick={test} disabled={!connected || !testNumber.trim() || busy !== null} className={btnGhost}>{busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Kirim pesan uji</button>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
