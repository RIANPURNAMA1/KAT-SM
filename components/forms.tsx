"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, XCircle } from "lucide-react";
import type { ActionState } from "@/lib/action";
import { btnClass } from "./ui";
import { cn } from "@/lib/utils";

export function SubmitButton({ children, variant = "primary", size = "md", className, pendingText, disabled }: {
  children: ReactNode; variant?: "primary" | "secondary" | "danger" | "success" | "ghost"; size?: "sm" | "md" | "lg";
  className?: string; pendingText?: string; disabled?: boolean;
}) {
  const { pending: formPending } = useFormStatus();
  const actionPending = useContext(ActionPendingContext);
  const pending = formPending || actionPending;
  return (
    <button type="submit" disabled={pending || disabled} className={btnClass(variant, size, className)}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {pending ? pendingText ?? "Memproses..." : children}
    </button>
  );
}

type ServerAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Status "sedang diproses" dari ActionForm (pengganti useFormStatus karena form tidak memakai prop action). */
const ActionPendingContext = createContext(false);

/**
 * Form yang memanggil server action dan menampilkan pesan sukses/galat.
 * `resetOnSuccess` mengosongkan form; `redirectTo` pindah halaman setelah sukses.
 */
export function ActionForm({ action, children, className, resetOnSuccess, redirectTo, onSuccess, confirm, errorModal, successModal }: {
  action: ServerAction; children: ReactNode; className?: string; resetOnSuccess?: boolean; redirectTo?: string;
  onSuccess?: () => void; confirm?: string;
  /** Tampilkan galat sebagai popup modal (bukan kotak merah di atas form) agar susunan form tidak bergeser. */
  errorModal?: boolean;
  /** Judul popup sukses; pesan dari server tampil di popup, lalu pindah halaman (redirect) setelah popup ditutup. */
  successModal?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const errRef = useRef<HTMLDivElement>(null);
  const approved = useRef(false);
  const [ask, setAsk] = useState(false);
  const [errOpen, setErrOpen] = useState(false);
  const [okOpen, setOkOpen] = useState(false);
  const router = useRouter();
  const lanjut = () => {
    const to = state?.redirectTo ?? redirectTo;
    if (to) router.push(to);
    else router.refresh();
  };
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
      // Dengan successModal, pindah halaman ditunda sampai popup sukses ditutup.
      if (successModal) setOkOpen(true);
      else lanjut();
    }
    if (state?.error) {
      if (errorModal) setErrOpen(true);
      else errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    // Submit lewat onSubmit (bukan prop `action`) agar React tidak me-reset isian form
    // setelah aksi selesai — saat galat, isian tetap ada dan hanya pesan galat yang muncul.
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !approved.current) { setAsk(true); return; }
        approved.current = false;
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(fd));
      }}
    >
      {/* col-span-full: pada form ber-grid (mis. checkout tiket 2 kolom) pesan memenuhi satu baris sendiri,
          tidak ikut menempati kolom sehingga susunan isian tidak bergeser. */}
      {state?.error && !errorModal && <div ref={errRef} className="col-span-full"><FormMessage ok={false} text={state.error} /></div>}
      {state?.ok && state.message && !successModal && <div className="col-span-full"><FormMessage ok text={state.message} /></div>}
      {successModal && <ConfirmDialog open={okOpen} tone="success" title={successModal} message={state?.message} infoOnly confirmLabel="Oke" onClose={() => { setOkOpen(false); lanjut(); }} />}
      <ActionPendingContext.Provider value={pending}>{children}</ActionPendingContext.Provider>
      {errorModal && <ConfirmDialog open={errOpen && !!state?.error} tone="danger" title="Periksa kembali isian Anda" message={state?.error} infoOnly onClose={() => setErrOpen(false)} />}
      {confirm && <ConfirmDialog open={ask} title="Konfirmasi" message={confirm} onClose={() => setAsk(false)} onConfirm={() => { approved.current = true; setAsk(false); ref.current?.requestSubmit(); }} />}
    </form>
  );
}

function FormMessage({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={cn("mb-3 flex items-start gap-2 rounded-md border px-3 py-2 text-sm", ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700")}>
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{text}</span>
    </div>
  );
}

type Tone = "primary" | "secondary" | "danger" | "success" | "ghost";
const TONE_UI: Record<string, { ring: string; icon: ReactNode; btn: Tone }> = {
  success: { ring: "bg-emerald-50 text-emerald-600", icon: <CheckCircle2 className="h-7 w-7" />, btn: "success" },
  danger: { ring: "bg-rose-50 text-rose-600", icon: <AlertTriangle className="h-7 w-7" />, btn: "danger" },
  info: { ring: "bg-primary/10 text-primary", icon: <HelpCircle className="h-7 w-7" />, btn: "primary" },
};

/** Dialog konfirmasi bergaya aplikasi (pengganti window.confirm / prompt / alert). */
export function ConfirmDialog({ open, tone = "info", title, message, confirmLabel, cancelLabel = "Batal", withReason, reasonLabel = "Alasan", onConfirm, onClose, infoOnly }: {
  open: boolean; tone?: "success" | "danger" | "info"; title: string; message?: ReactNode; confirmLabel?: string; cancelLabel?: string;
  withReason?: boolean; reasonLabel?: string; onConfirm?: (reason: string) => void; onClose: () => void; infoOnly?: boolean;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReason(""); setTouched(false); } }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  const ui = TONE_UI[tone];
  const missing = withReason && !reason.trim();
  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-[3px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="cd-title" className="rv-pop w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <span className={cn("mx-auto grid h-14 w-14 place-items-center rounded-full", ui.ring)}>{ui.icon}</span>
        <h3 id="cd-title" className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
        {message && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{message}</p>}
        {withReason && (
          <div className="mt-4 text-left">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">{reasonLabel} <span className="text-rose-500">*</span></label>
            <textarea
              autoFocus value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setTouched(true)} rows={3} maxLength={500}
              placeholder="Tulis alasan singkat..."
              className={cn("w-full resize-none rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-4", touched && missing ? "border-rose-400 focus:ring-rose-100" : "border-slate-300 focus:border-primary focus:ring-primary/15")}
            />
            {touched && missing && <p className="mt-1 text-xs text-rose-600">Alasan wajib diisi.</p>}
          </div>
        )}
        <div className="mt-6 flex gap-2.5">
          {!infoOnly && <button type="button" onClick={onClose} className="h-11 flex-1 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50">{cancelLabel}</button>}
          <button
            type="button" autoFocus={!withReason}
            onClick={() => { if (infoOnly) return onClose(); if (missing) { setTouched(true); return; } onConfirm?.(reason.trim()); }}
            className={btnClass(ui.btn, "lg", "flex-1")}
          >{confirmLabel ?? (infoOnly ? "Mengerti" : "Ya, lanjutkan")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Tombol aksi sekali klik (approve, hapus, dsb) dengan dialog konfirmasi & input alasan opsional. */
export function ActionButton({ action, fields = {}, label, variant = "secondary", size = "sm", confirm, reasonPrompt, className, title, confirmLabel }: {
  action: ServerAction; fields?: Record<string, string | number>; label: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "success" | "ghost"; size?: "sm" | "md"; confirm?: string; reasonPrompt?: string; className?: string;
  title?: string; confirmLabel?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);
  const approved = useRef(false);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
    if (state?.error) setErr(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const tone = variant === "success" ? "success" : variant === "danger" ? "danger" : "info";
  const needs = Boolean(reasonPrompt || confirm);
  return (
    <form
      ref={formRef}
      action={formAction}
      className={cn("inline", className)}
      onSubmit={(e) => {
        if (needs && !approved.current) { e.preventDefault(); setAsk(true); return; }
        approved.current = false;
      }}
    >
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
      <input ref={reasonRef} type="hidden" name="reason" />
      <SubmitButton variant={variant} size={size} pendingText="...">{label}</SubmitButton>
      <ConfirmDialog
        open={ask} tone={tone}
        title={title ?? (reasonPrompt ? "Tolak dengan alasan" : variant === "success" ? "Konfirmasi persetujuan" : variant === "danger" ? "Konfirmasi tindakan" : "Konfirmasi")}
        message={reasonPrompt ? undefined : confirm}
        withReason={Boolean(reasonPrompt)} reasonLabel={reasonPrompt?.replace(/:$/, "")}
        confirmLabel={confirmLabel ?? (variant === "success" ? "Ya, setujui" : variant === "danger" ? (reasonPrompt ? "Kirim penolakan" : "Ya, lanjutkan") : "Ya, lanjutkan")}
        onClose={() => setAsk(false)}
        onConfirm={(r) => { if (reasonRef.current) reasonRef.current.value = r; approved.current = true; setAsk(false); formRef.current?.requestSubmit(); }}
      />
      <ConfirmDialog open={err !== null} tone="danger" title="Tindakan gagal" message={err ?? ""} infoOnly onClose={() => setErr(null)} />
    </form>
  );
}

/** Modal sederhana untuk form tambah/ubah. */
export function Modal({ trigger, title, children, wide }: { trigger: (open: () => void) => ReactNode; title: string; children: (close: () => void) => ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className={cn("w-full rounded-md bg-white shadow-soft", wide ? "max-w-3xl" : "max-w-lg")}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="font-semibold text-slate-900">{title}</h3>
              <button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-500 hover:text-ink">✕</button>
            </div>
            <div className="p-5">{children(() => setOpen(false))}</div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function CopyButton({ text, label = "Salin" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className={btnClass("secondary", "sm")}
    >
      {done ? "Tersalin ✓" : label}
    </button>
  );
}
