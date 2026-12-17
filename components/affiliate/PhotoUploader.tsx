"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { removeAffiliatePhoto, uploadAffiliatePhoto } from "@/app/member/profile-actions";
import { useTranslations } from "next-intl";

/** Foto profil: pilih → pratinjau → simpan. Hapus mengembalikan ke inisial. */
export function PhotoUploader({ photoUrl, initials }: { photoUrl: string | null; initials: string }) {
  const [state, action, pending] = useActionState(uploadAffiliatePhoto, null);
  const [rm, rmAction, rmPending] = useActionState(removeAffiliatePhoto, null);
  const t = useTranslations("profile.photo");
  const tc = useTranslations("common");
  const [preview, setPreview] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => { if (state?.ok || rm?.ok) { setPreview(null); if (ref.current) ref.current.value = ""; router.refresh(); } }, [state, rm]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = preview ?? photoUrl;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt={t("alt")} className="h-24 w-24 rounded-full object-cover ring-4 ring-primary/15" />
        ) : (
          <span className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-2xl font-bold text-white ring-4 ring-primary/15">{initials}</span>
        )}
        <label htmlFor="photo-input" className="absolute -bottom-1 -right-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-primary text-white shadow-soft ring-2 ring-white hover:brightness-110"><Camera className="h-4 w-4" /></label>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <form action={action} className="space-y-2">
          <input ref={ref} id="photo-input" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; setPreview((o) => { if (o) URL.revokeObjectURL(o); return f ? URL.createObjectURL(f) : null; }); }} />
          <p className="text-xs text-slate-500">{t("hint")}</p>
          <div className="flex flex-wrap gap-2">
            {preview ? (
              <>
                <button disabled={pending} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60">{pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {t("save")}</button>
                <button type="button" onClick={() => { setPreview(null); if (ref.current) ref.current.value = ""; }} className="h-9 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700">{tc("cancel")}</button>
              </>
            ) : (
              <label htmlFor="photo-input" className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary"><Camera className="h-3.5 w-3.5" /> {photoUrl ? t("change") : t("upload")}</label>
            )}
          </div>
        </form>
        {photoUrl && !preview && (
          <form action={rmAction}><button disabled={rmPending} className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"><Trash2 className="h-3.5 w-3.5" /> {t("remove")}</button></form>
        )}
        {(state?.error || rm?.error) && <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{state?.error ?? rm?.error}</p>}
        {(state?.ok || rm?.ok) && <p className="text-xs font-medium text-emerald-600">{state?.message ?? rm?.message}</p>}
      </div>
    </div>
  );
}
