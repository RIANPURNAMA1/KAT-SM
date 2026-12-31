"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Check, CheckCircle2, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { VideoPlayer } from "@/app/member/VideoPlayer";

type Video = { kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string };
const menit = (d: number) => `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;

/** Video sambutan: wajib ditonton utuh sekali, bisa dilanjutkan, dan setelah selesai bebas ditonton ulang. */
export function PemutarSambutan({ id, title, detik, selesai, ...v }: Video & { id: number; title: string; detik: number; selesai: boolean }) {
  const t = useTranslations("tools.smClass");
  const label = selesai ? t("replayWelcome") : detik > 0 ? t("resumeFrom", { time: menit(detik) }) : t("playWelcome");
  return <VideoPlayer {...v} videoId={id} title={title} replay={selesai} noSkip mulai={selesai ? 0 : detik} simpan={{ v: id }} label={label} polos={v.kind !== "embed"} />;
}

/**
 * Halaman materi: pemutar (bila video), isi, lalu status selesai.
 * Video (YouTube / file) tercatat selesai otomatis setelah ditonton sampai habis dan tidak bisa dilewati,
 * jadi tidak ada tombol "Tandai selesai". Tombol itu hanya untuk artikel, e-book, tautan, dan video sematan.
 */
export function MateriInteraktif({ id, title, video, detik, selesai, dilacak, tandai, children }: {
  id: number; title: string; video: Video | null; detik: number; selesai: boolean; dilacak: boolean;
  tandai: () => Promise<unknown>; children: ReactNode;
}) {
  const t = useTranslations("tools.smClass");
  const [sudah, setSudah] = useState(selesai);
  const [pending, start] = useTransition();
  const otomatis = video !== null && video.kind !== "embed";
  const simpanSelesai = async () => { if (dilacak && !sudah) { await tandai(); setSudah(true); } };
  return (
    <div className="space-y-3.5">
      {video && (
        <VideoPlayer {...video} videoId={id} title={title} noSkip={!sudah} mulai={sudah ? 0 : detik} simpan={{ m: id }} polos onComplete={simpanSelesai}
          label={!sudah && detik > 0 ? t("resumeFrom", { time: menit(detik) }) : t("playVideo")} />
      )}
      {dilacak && (sudah
        ? <p className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-[13px] font-semibold text-emerald-700"><CheckCircle2 className="h-[18px] w-[18px]" /> {t("markedDone")}</p>
        : otomatis
          ? <p className="flex items-start gap-2 rounded-2xl bg-brand-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand-600"><Info className="mt-0.5 h-4 w-4 shrink-0" /> {t("autoDone")}</p>
          : null)}
      {children}
      {dilacak && !sudah && !otomatis && (
        <button type="button" disabled={pending} onClick={() => start(async () => { await tandai(); setSudah(true); })} className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[14px] font-semibold text-white transition hover:brightness-110 active:scale-[.99] disabled:opacity-50"><Check className="h-[18px] w-[18px]" /> {pending ? t("saving") : t("markDone")}</button>
      )}
    </div>
  );
}
