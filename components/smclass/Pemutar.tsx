"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Check, CheckCircle2, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { VideoPlayer } from "@/app/member/VideoPlayer";

type Video = { kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string };
const menit = (d: number) => `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;

/** Layar gelap dengan tombol putar; video baru dimuat setelah ditekan supaya halaman ringan. */
function Layar({ teks, onPlay }: { teks: string; onPlay: () => void }) {
  return (
    <button type="button" onClick={onPlay} className="grid aspect-video w-full place-items-center rounded-2xl bg-[#173A5E] text-white transition active:scale-[.995]">
      <span className="flex flex-col items-center gap-4 px-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-[#fff] text-[#1789D1]"><Play className="ml-1 h-8 w-8" strokeWidth={1.8} /></span>
        <span className="text-[13px]">{teks}</span>
      </span>
    </button>
  );
}

/** Video sambutan: wajib ditonton utuh sekali, bisa dilanjutkan, dan setelah selesai bebas ditonton ulang. */
export function PemutarSambutan({ id, title, detik, selesai, ...v }: Video & { id: number; title: string; detik: number; selesai: boolean }) {
  const t = useTranslations("tools.smClass");
  const [main, setMain] = useState(false);
  if (!main) return <Layar teks={selesai ? t("replayWelcome") : detik > 0 ? t("resumeFrom", { time: menit(detik) }) : t("playWelcome")} onPlay={() => setMain(true)} />;
  return <VideoPlayer {...v} videoId={id} title={title} replay={selesai} noSkip mulai={selesai ? 0 : detik} simpan={{ v: id }} autoPlay polos={v.kind !== "embed"} />;
}

/** Halaman materi: pemutar (bila video), isi, lalu tombol "Tandai sebagai selesai". */
export function MateriInteraktif({ id, title, video, detik, selesai, dilacak, wajibTonton, tandai, children }: {
  id: number; title: string; video: Video | null; detik: number; selesai: boolean; dilacak: boolean;
  /** Kelas berurutan: tombol selesai baru aktif setelah video habis diputar. */ wajibTonton: boolean;
  tandai: () => Promise<unknown>; children: ReactNode;
}) {
  const t = useTranslations("tools.smClass");
  const [main, setMain] = useState(false);
  const [habis, setHabis] = useState(false);
  const [pending, start] = useTransition();
  const simpanSelesai = async () => { setHabis(true); if (dilacak && !selesai) await tandai(); };
  const tahan = wajibTonton && !habis && video !== null && video.kind !== "embed";
  return (
    <div className="space-y-4">
      {video && (main
        ? <VideoPlayer {...video} videoId={id} title={title} noSkip={wajibTonton && !selesai} mulai={selesai ? 0 : detik} simpan={{ m: id }} autoPlay polos onComplete={simpanSelesai} />
        : <Layar teks={!selesai && detik > 0 ? t("resumeFrom", { time: menit(detik) }) : t("playVideo")} onPlay={() => setMain(true)} />)}
      {children}
      {dilacak && (selesai
        ? <p className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-5 w-5" /> {t("markedDone")}</p>
        : <div>
            <button type="button" disabled={pending || tahan} onClick={() => start(async () => { await tandai(); })} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[.99] disabled:opacity-50"><Check className="h-5 w-5" /> {pending ? t("saving") : t("markDone")}</button>
            {tahan && <p className="mt-2 text-center text-xs text-ink-500">{t("watchToFinish")}</p>}
          </div>)}
    </div>
  );
}
