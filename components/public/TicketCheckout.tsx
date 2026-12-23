"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Lock, MessageCircle, ShieldCheck, Ticket } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { buyTicket, checkFreeEventDuplicate, registerFreeEvent } from "@/app/tiket/[slug]/actions";
import { cn } from "@/lib/utils";
import { BUILTIN_META, type FormField } from "@/lib/event-form";

const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
/** strikePrice: harga coret (tampil dicoret bila lebih besar dari harga jual). */
type Opt = { id: number; name: string; price: number; strikePrice?: number | null; available: number; kodeUnik?: number };
const hasStrike = (o?: { price: number; strikePrice?: number | null }) => !!o?.strikePrice && o.strikePrice > o.price;
type Area = { code: string; name: string };

/** Ambil daftar wilayah (provinsi → kabupaten/kota → kecamatan) dari proxy wilayah.id. */
function useAreas(path: string | null) {
  const [list, setList] = useState<Area[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!path) { setList([]); return; }
    let live = true;
    setLoading(true);
    fetch(`/api/wilayah/${path}`).then((r) => r.json()).then((j) => live && setList(j.data ?? [])).catch(() => live && setList([])).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [path]);
  return [list, loading] as const;
}

const DUP_MSG = {
  whatsapp: "Nomor WhatsApp ini sudah terdaftar di event ini.",
  email: "Email ini sudah terdaftar di event ini.",
} as const;
const merah = "!border-rose-400 bg-rose-50/40 focus:!border-rose-500 focus:!ring-rose-100";

/**
 * Cek langsung ke server (jeda 500 ms setelah berhenti mengetik) apakah WA/email sudah terdaftar
 * di event gratis ini, supaya kolomnya langsung merah sebelum tombol daftar ditekan.
 */
function useDuplicateCheck(eventId: number | undefined) {
  const [wa, setWa] = useState("");
  const [email, setEmail] = useState("");
  const [taken, setTaken] = useState({ whatsapp: false, email: false });
  const [checking, setChecking] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (!eventId) return;
    const waDigits = wa.replace(/\D/g, "");
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
    if (waDigits.length < 9 && !emailOk) { setTaken({ whatsapp: false, email: false }); setChecking(false); return; }
    const id = ++seq.current;
    setChecking(true);
    const t = setTimeout(() => {
      checkFreeEventDuplicate(eventId, waDigits.length >= 9 ? wa : "", emailOk ? email : "")
        .then((r) => id === seq.current && setTaken(r))
        .catch(() => id === seq.current && setTaken({ whatsapp: false, email: false }))
        .finally(() => id === seq.current && setChecking(false));
    }, 500);
    return () => clearTimeout(t);
  }, [eventId, wa, email]);
  return { setWa, setEmail, taken, checking };
}

function DupError({ msg }: { msg: string }) {
  return <span role="alert" className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600"><AlertCircle className="h-3.5 w-3.5 shrink-0" /> {msg}</span>;
}

/**
 * Checkout tiket publik: pilih tiket → data pembeli, dengan ringkasan pesanan di kanan (gaya checkout modern).
 * Bila `free` diisi (event gratis): tanpa tiket & pembayaran — langsung daftar sebagai peserta.
 */
export function TicketCheckout({ options, fields, refCode, eventName, via, notice, free }: {
  options: Opt[]; fields: FormField[]; refCode: string; eventName: string; via?: string; notice?: string;
  free?: { eventId: number; groupUrl?: string; strikePrice?: number | null };
}) {
  const [done, setDone] = useState(false);
  const firstOk = options.find((o) => o.available > 0) ?? options[0];
  const [sel, setSel] = useState(firstOk?.id);
  const cur = options.find((o) => o.id === sel) ?? firstOk;
  const q = 1; // setiap pembelian = 1 tiket
  // Total sudah termasuk kode unik; invoice memakai kode yang sama.
  const total = (cur?.price ?? 0) * q + (cur?.kodeUnik ?? 0);
  const showPicker = !via && options.filter((o) => o.available > 0).length > 1;
  const [gender, setGender] = useState("");
  const [prov, setProv] = useState<Area | null>(null);
  const [reg, setReg] = useState<Area | null>(null);
  const [provs, loadingProv] = useAreas("provinces.json");
  const [regs, loadingReg] = useAreas(prov ? `regencies/${prov.code}.json` : null);
  const dup = useDuplicateCheck(free?.eventId);
  const adaDuplikat = dup.taken.whatsapp || dup.taken.email;

  // data-ticket-done: halaman tiket menyembunyikan kartu info event (gambar + judul + jadwal) saat pendaftaran berhasil.
  if (free && done) return (
    <div data-ticket-done className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-7 w-7" /></span>
      <h2 className="mt-4 text-lg font-bold text-slate-900">Pendaftaran berhasil!</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">Anda sudah terdaftar sebagai peserta <b className="text-slate-800">{eventName}</b>. Informasi acara akan dikirim melalui WhatsApp.</p>
      {free.groupUrl && (
        <a href={free.groupUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-semibold text-white hover:bg-emerald-600"><MessageCircle className="h-4 w-4" /> Gabung grup WhatsApp</a>
      )}
    </div>
  );

  return (
    <ActionForm action={free ? registerFreeEvent : buyTicket} onSuccess={() => setDone(true)} errorModal className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <input type="hidden" name="ref" value={refCode} />
      {free ? <input type="hidden" name="eventId" value={free.eventId} /> : <>
        <input type="hidden" name="ticketTypeId" value={sel} />
        <input type="hidden" name="quantity" value={q} />
        <input type="hidden" name="kodeUnik" value={cur?.kodeUnik ?? 0} />
      </>}
      <input type="hidden" name="gender" value={gender} />
      <input type="hidden" name="province" value={prov?.name ?? ""} />
      <input type="hidden" name="regency" value={reg?.name ?? ""} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <div className="space-y-5">
        {notice && <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{notice}</div>}

        {!free && showPicker && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900"><span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white">1</span> Pilih tiket</h2>
          <div className="mt-4 space-y-2.5">
            {options.map((o) => {
              const on = o.id === sel, off = o.available <= 0;
              return (
                <label key={o.id} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border-2 p-4 transition", on ? "border-primary bg-primary/5" : "border-slate-200 hover:border-slate-300", off && "cursor-not-allowed opacity-50")}>
                  <input type="radio" className="sr-only" disabled={off} checked={on} onChange={() => setSel(o.id)} />
                  <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", on ? "border-primary" : "border-slate-300")}>{on && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{o.name}</p>
                    <p className="text-xs text-slate-500">{off ? "Habis" : o.available <= 10 ? `Sisa ${o.available} tiket` : "Tersedia"}</p>
                  </div>
                  <div className="text-right leading-tight">
                    {hasStrike(o) && <p className="text-xs text-rose-500 line-through">{rp(o.strikePrice!)}</p>}
                    <p className="text-base font-bold text-primary">{rp(o.price)}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </section>
        )}

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Data diri</h2>
          <p className="mt-0.5 text-xs text-slate-500">Isi sesuai identitas. Data dipakai untuk pendaftaran peserta{free ? "" : " dan penerbitan tiket"}.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {fields.map((f) => {
              const wide = f.key === "custom" ? f.type === "textarea" || f.type === "radio" || f.type === "checkbox" : BUILTIN_META[f.key].wide;
              const span = wide ? "sm:col-span-2" : "";
              const hint = f.hint;
              if (f.key === "name") return <Field key={f.id} label={f.label} required hint={hint} className={span}><Input name="name" required minLength={2} maxLength={150} placeholder={f.placeholder} autoComplete="name" /></Field>;
              if (f.key === "whatsapp") return (
                <Field key={f.id} label={f.label} required hint={dup.taken.whatsapp ? undefined : hint} className={span}>
                  <Input name="whatsapp" required maxLength={20} placeholder={f.placeholder} inputMode="tel" autoComplete="tel" onChange={(e) => dup.setWa(e.target.value)} aria-invalid={dup.taken.whatsapp} className={cn(dup.taken.whatsapp && merah)} />
                  {dup.taken.whatsapp && <DupError msg={DUP_MSG.whatsapp} />}
                </Field>
              );
              if (f.key === "email") return (
                <Field key={f.id} label={f.label} required={f.required} hint={dup.taken.email ? undefined : hint} className={span}>
                  <Input name="email" type="email" required={f.required} maxLength={191} placeholder={f.placeholder} autoComplete="email" onChange={(e) => dup.setEmail(e.target.value)} aria-invalid={dup.taken.email} className={cn(dup.taken.email && merah)} />
                  {dup.taken.email && <DupError msg={DUP_MSG.email} />}
                </Field>
              );
              if (f.key === "gender") return (
                <div key={f.id} className={span}>
                  <span className="mb-1.5 block text-xs font-semibold text-ink-700">{f.label} {f.required && <span className="text-rose-500">*</span>}</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[["L", "Laki-laki"], ["P", "Perempuan"]].map(([v, l]) => (
                      <button key={v} type="button" onClick={() => setGender(v)} aria-pressed={gender === v} className={cn("h-10 rounded-lg border-2 text-sm font-semibold transition", gender === v ? "border-primary bg-primary/5 text-primary" : "border-slate-200 text-slate-600 hover:border-slate-300")}>{l}</button>
                    ))}
                  </div>
                </div>
              );
              if (f.key === "location") return (
                <div key={f.id} className={cn("grid gap-4 sm:grid-cols-2", span)}>
                  <Field label="Provinsi" required={f.required}>
                    <Select required={f.required} value={prov?.code ?? ""} onChange={(e) => { setProv(provs.find((x) => x.code === e.target.value) ?? null); setReg(null); }}>
                      <option value="">{loadingProv ? "Memuat..." : "Pilih provinsi"}</option>
                      {provs.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Kabupaten / Kota" required={f.required}>
                    <Select required={f.required} disabled={!prov} value={reg?.code ?? ""} onChange={(e) => { setReg(regs.find((x) => x.code === e.target.value) ?? null); }}>
                      <option value="">{loadingReg ? "Memuat..." : prov ? "Pilih kabupaten/kota" : "Pilih provinsi dulu"}</option>
                      {regs.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                    </Select>
                  </Field>
                </div>
              );
              if (f.key === "address") return <Field key={f.id} label={f.label} required={f.required} hint={hint} className={span}><Textarea name="address" required={f.required} minLength={f.required ? 8 : undefined} maxLength={300} placeholder={f.placeholder} className="min-h-[80px]" /></Field>;
              if (f.key === "motivation") return <Field key={f.id} label={f.label} required={f.required} hint={hint} className={span}><Textarea name="motivation" required={f.required} maxLength={1000} placeholder={f.placeholder} className="min-h-[90px]" /></Field>;
              // ---- bidang custom
              const n = `x_${f.id}`;
              if (f.type === "textarea") return <Field key={f.id} label={f.label} required={f.required} hint={hint} className={span}><Textarea name={n} required={f.required} maxLength={1000} placeholder={f.placeholder} className="min-h-[90px]" /></Field>;
              if (f.type === "select") return (
                <Field key={f.id} label={f.label} required={f.required} hint={hint} className={span}>
                  <Select name={n} required={f.required} defaultValue=""><option value="">{f.placeholder || "Pilih"}</option>{f.options?.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
                </Field>
              );
              if (f.type === "radio" || f.type === "checkbox") return (
                <div key={f.id} className={span}>
                  <span className="mb-1.5 block text-xs font-semibold text-ink-700">{f.label} {f.required && <span className="text-rose-500">*</span>}</span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {f.options?.map((o, i) => (
                      <label key={o} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                        <input type={f.type} name={n} value={o} required={f.required && f.type === "radio" && i === 0} className="h-4 w-4 accent-[#025B95]" />
                        {o}
                      </label>
                    ))}
                  </div>
                  {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
                </div>
              );
              return <Field key={f.id} label={f.label} required={f.required} hint={hint} className={span}><Input name={n} type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} required={f.required} maxLength={200} placeholder={f.placeholder} /></Field>;
            })}
          </div>
        </section>
      </div>

      {free ? (
        <>
      {/* Ringkasan pendaftaran (event gratis) */}
      <aside className="lg:sticky lg:top-6">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-base font-bold text-slate-900">Ringkasan pendaftaran</h2></div>
          <div className="space-y-3 px-5 py-4 text-sm">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Ticket className="h-5 w-5" /></span>
              <div className="min-w-0"><p className="font-semibold leading-snug text-slate-900">{eventName}</p><p className="text-xs text-slate-500">Pendaftaran peserta</p></div>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3"><span className="font-semibold text-slate-900">Biaya</span><span className="flex items-baseline gap-2">{free?.strikePrice ? <s className="text-sm font-medium text-rose-500">{rp(free.strikePrice)}</s> : null}<span className="text-xl font-bold text-emerald-600">Gratis</span></span></div>
          </div>
          <div className="space-y-3 rounded-b-lg bg-slate-50 px-5 py-4">
            <SubmitButton className="w-full" size="lg" pendingText="Mendaftarkan..." disabled={adaDuplikat}>Daftar sekarang</SubmitButton>
            {dup.checking && <p className="flex items-center gap-1.5 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Mengecek data...</p>}
            {adaDuplikat && !dup.checking && <p className="text-xs font-medium text-rose-600">Nomor WhatsApp / email sudah terdaftar. Gunakan data lain untuk mendaftar.</p>}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Event ini gratis — tidak perlu tiket maupun pembayaran.</p>
          </div>
        </div>
      </aside>
        </>
      ) : (
        <>
      {/* Ringkasan pesanan */}
      <aside className="lg:sticky lg:top-6">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-base font-bold text-slate-900">Ringkasan pesanan</h2></div>
          <div className="space-y-3 px-5 py-4 text-sm">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Ticket className="h-5 w-5" /></span>
              <div className="min-w-0"><p className="font-semibold leading-snug text-slate-900">{eventName}</p><p className="text-xs text-slate-500">{cur?.name} · 1 tiket</p></div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-slate-600">
              <div className="flex justify-between"><span>Harga tiket</span><span className="flex items-baseline gap-2">{hasStrike(cur) && <s className="text-xs text-rose-500">{rp(cur!.strikePrice!)}</s>}{rp(cur?.price ?? 0)}</span></div>
              {hasStrike(cur) && <div className="flex justify-between text-emerald-600"><span>Hemat</span><span className="font-semibold">{rp((cur!.strikePrice! - cur!.price) * q)}</span></div>}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3"><span className="font-semibold text-slate-900">Total</span><span className="text-xl font-bold text-primary">{rp(total)}</span></div>
          </div>
          <div className="space-y-3 rounded-b-lg bg-slate-50 px-5 py-4">
            <SubmitButton className="w-full" size="lg" pendingText="Membuat invoice..." disabled={!cur || cur.available <= 0}><Lock className="h-4 w-4" /> Lanjut ke pembayaran</SubmitButton>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Tiket diterbitkan setelah pembayaran terverifikasi. Anda punya waktu 24 jam untuk membayar.</p>
          </div>
        </div>
      </aside>
        </>
      )}
    </ActionForm>
  );
}
