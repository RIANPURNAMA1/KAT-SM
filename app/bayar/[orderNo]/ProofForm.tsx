"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Hourglass, MessageCircle, UploadCloud } from "lucide-react";
import { Field, Input, Select } from "@/components/ui";
import { SubmitButton } from "@/components/forms";
import { uploadProofAction } from "./actions";

const BANKS = ["BCA", "BRI", "BNI", "Mandiri", "BSI (Bank Syariah Indonesia)", "CIMB Niaga", "Permata", "Danamon", "OCBC NISP", "Maybank", "Panin", "BTN", "Bank Mega", "Bank Jago", "SeaBank", "Jenius (BTPN)", "blu by BCA Digital", "Allo Bank", "Neo Commerce", "Bank Woori Saudara", "Bank Hana (KEB Hana)", "Shinhan Bank", "KB Kookmin", "Woori Bank Korea", "NH Nonghyup"];
const EWALLETS = ["GoPay", "OVO", "DANA", "ShopeePay", "LinkAja", "iSaku", "Sakuku", "Wise", "PayPal"];

/**
 * Form unggah bukti transfer. Setelah terkirim: tampil dialog konfirmasi,
 * lalu otomatis kembali ke halaman asal (mis. detail event) bila `backHref` diberikan.
 */
export function ProofForm({ orderNo, defaultName, replace, backHref, backLabel, groupUrl }: {
  orderNo: string; defaultName: string; replace?: boolean; backHref?: string; backLabel?: string; groupUrl?: string;
}) {
  const [state, action] = useActionState(uploadProofAction, null);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(6);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const pick = (f: File | null) => {
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null; });
    setFile(f);
    if (!f && fileRef.current) fileRef.current.value = "";
  };

  useEffect(() => {
    if (state?.ok) { ref.current?.reset(); pick(null); setLeft(6); setOpen(true); }
  }, [state]);

  const done = () => { setOpen(false); if (backHref) router.push(backHref); else router.refresh(); };

  useEffect(() => {
    if (!open || !backHref) return; // tanpa tujuan kembali: dialog ditutup manual
    if (left <= 0) { done(); return; }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, left]);

  return (
    <>
      <p className="mb-3 text-sm font-semibold text-slate-800">{replace ? "Ganti bukti pembayaran" : "Unggah bukti pembayaran"}</p>
      <form ref={ref} action={action} className="space-y-3">
        {state?.error && <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</div>}
        <input type="hidden" name="orderNo" value={orderNo} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama pengirim" required><Input name="senderName" required defaultValue={defaultName} /></Field>
          <Field label="Bank / e-wallet pengirim">
            <Select name="bankName" defaultValue="">
              <option value="">Pilih bank atau e-wallet</option>
              <optgroup label="Bank">{BANKS.map((b) => <option key={b} value={b}>{b}</option>)}</optgroup>
              <optgroup label="E-Wallet">{EWALLETS.map((b) => <option key={b} value={b}>{b}</option>)}</optgroup>
              <option value="Lainnya">Lainnya</option>
            </Select>
          </Field>
        </div>
        <Field label="File bukti transfer" hint="JPG, PNG, WEBP, atau PDF — maks 4MB" required>
          <div>
            <input
              ref={fileRef} type="file" name="proof" required className="sr-only" id="proof-file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
            />
            {!file ? (
              <label htmlFor="proof-file" className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center transition hover:border-primary hover:bg-primary/5">
                <UploadCloud className="h-8 w-8 text-primary" />
                <span className="text-sm font-semibold text-slate-800">Klik untuk memilih file</span>
                <span className="text-xs text-slate-500">Foto/screenshot bukti transfer atau PDF</span>
              </label>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Pratinjau bukti transfer" className="h-24 w-24 shrink-0 rounded-md border border-slate-200 object-cover" />
                ) : (
                  <span className="grid h-24 w-24 shrink-0 place-items-center rounded-md bg-rose-50 text-rose-600"><FileText className="h-9 w-9" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB{file.size > 4 * 1024 * 1024 ? " · melebihi 4MB" : ""}</p>
                  <div className="mt-2 flex gap-2">
                    {preview && <a href={preview} target="_blank" rel="noreferrer" className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary">Lihat penuh</a>}
                    <label htmlFor="proof-file" className="cursor-pointer rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary">Ganti</label>
                    <button type="button" onClick={() => pick(null)} className="rounded-full px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">Hapus</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Field>
        <SubmitButton className="w-full" size="lg" pendingText="Mengunggah...">Kirim bukti pembayaran</SubmitButton>
      </form>

      {open && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-md bg-white p-6 text-center shadow-soft">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-8 w-8" /></span>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Bukti pembayaran diterima</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Terima kasih. Bukti pembayaran untuk invoice <b className="font-mono text-slate-800">{orderNo}</b> telah kami terima dan akan diverifikasi oleh tim admin.
            </p>
            <div className="mt-4 flex items-start gap-2 rounded-md bg-violet-50 px-3 py-2.5 text-left text-xs text-violet-700">
              <Hourglass className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Proses verifikasi umumnya memerlukan waktu singkat. Status akan diperbarui otomatis setelah pembayaran dikonfirmasi.</span>
            </div>
            {groupUrl && (
              <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-left">
                <p className="text-sm font-semibold text-emerald-800">Satu langkah lagi</p>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-700">Gabung grup WhatsApp peserta untuk mendapat informasi acara dan konfirmasi dari admin.</p>
                <a href={groupUrl} target="_blank" rel="noreferrer" className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-semibold text-white hover:bg-emerald-600"><MessageCircle className="h-4 w-4" /> Gabung grup WhatsApp</a>
              </div>
            )}
            <button onClick={done} className={`mt-3 inline-flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold ${groupUrl ? "border border-slate-300 bg-white text-slate-700" : "mt-5 bg-primary text-white"}`}>
              {backLabel ?? (groupUrl ? "Nanti saja" : "Mengerti")}{backHref ? ` (${left})` : ""}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
