"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { markVideoDone } from "./actions";

type Props = { videoId: number; kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string; title: string; replay?: boolean; noSkip?: boolean; onComplete?: () => Promise<unknown>;
  /** Simpan posisi tonton ke akun: v = video sambutan, m = materi. */ simpan?: { v?: number; m?: number };
  /** Lanjutkan dari detik ini. */ mulai?: number; autoPlay?: boolean;
  /** Tanpa petunjuk & tombol di bawah video (halaman menyediakannya sendiri). */ polos?: boolean };

// Muat YouTube IFrame API sekali saja.
let ytReady: Promise<void> | null = null;
function loadYT(): Promise<void> {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve) => {
    const w = window as unknown as { YT?: { Player: unknown }; onYouTubeIframeAPIReady?: () => void };
    if (w.YT?.Player) return resolve();
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return ytReady;
}

export function VideoPlayer({ videoId, kind, url, youtubeId, title, replay, noSkip, onComplete, simpan, mulai = 0, autoPlay, polos }: Props) {
  const t = useTranslations("tools");
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [ended, setEnded] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const guard = !!noSkip && !replay; // wajib tonton penuh: dilarang melompat maju
  const maxT = useRef(mulai);
  const [putus, setPutus] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const kini = useRef(mulai); // detik terakhir yang diputar
  const terkirim = useRef(mulai);

  /** Kirim posisi tonton: tiap 10 detik, saat dijeda, dan saat halaman ditinggalkan. Gagal kirim dicoba lagi berikutnya. */
  const kirim = () => {
    if (!simpan || replay || Math.abs(kini.current - terkirim.current) < 1) return;
    const s = Math.floor(kini.current), body = JSON.stringify({ ...simpan, s });
    fetch("/api/member/posisi-video", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).then((r) => { if (r.ok) terkirim.current = s; }).catch(() => {});
  };
  const catat = (t: number) => { kini.current = guard ? Math.min(t, maxT.current + 2) : t; if (Math.abs(kini.current - terkirim.current) >= 10) kirim(); };
  useEffect(() => {
    const pergi = () => { if (document.visibilityState === "hidden") kirim(); };
    document.addEventListener("visibilitychange", pergi);
    window.addEventListener("pagehide", kirim);
    return () => { document.removeEventListener("visibilitychange", pergi); window.removeEventListener("pagehide", kirim); kirim(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = () => {
    if (replay) return; // tonton ulang: progres tidak diubah
    setEnded(true);
    start(async () => { await (onComplete ? onComplete() : markVideoDone(videoId)); });
  };

  useEffect(() => {
    if (kind !== "youtube" || !youtubeId || !holder.current) return;
    let player: { destroy?: () => void; getCurrentTime?: () => number; seekTo?: (t: number, a: boolean) => void } | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    loadYT().then(() => {
      if (cancelled || !holder.current) return;
      const el = document.createElement("div");
      el.id = `yt-${id}`;
      holder.current.innerHTML = "";
      holder.current.appendChild(el);
      const YT = (window as unknown as { YT: { Player: new (id: string, o: unknown) => NonNullable<typeof player> } }).YT;
      player = new YT.Player(el.id, {
        videoId: youtubeId, width: "100%", height: "100%",
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(mulai), autoplay: autoPlay ? 1 : 0 },
        events: {
          onStateChange: (e: { data: number }) => { if (e.data === 0) done(); if (e.data === 2) kirim(); },
          // Kecepatan putar dikunci 1x: setiap ada perubahan langsung dikembalikan.
          onPlaybackRateChange: (e: { data: number; target: { setPlaybackRate: (r: number) => void } }) => { if (e.data !== 1) e.target.setPlaybackRate(1); },
        },
      });
      if (guard || simpan) {
        timer = setInterval(() => {
          const t = player?.getCurrentTime?.();
          if (typeof t !== "number") return;
          if (guard && t > maxT.current + 2) player?.seekTo?.(maxT.current, true);
          else { maxT.current = Math.max(maxT.current, t); if (t > 0) catat(t); }
        }, 500);
      }
    });
    return () => { cancelled = true; if (timer) clearInterval(timer); player?.destroy?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, youtubeId, id]);

  return (
    <div>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
        {kind === "youtube" && <div ref={holder} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />}
        {kind === "file" && <video ref={video} src={url} autoPlay={autoPlay} playsInline onLoadedMetadata={(e) => { const v = e.currentTarget, t = kini.current; if (t > 0 && t < v.duration - 1) v.currentTime = t; }} onPause={kirim} onError={() => setPutus(true)} onPlaying={() => setPutus(false)} controls controlsList="nodownload noplaybackrate" disablePictureInPicture onEnded={done} onTimeUpdate={(e) => { const v = e.currentTarget; if (v.seeking) return; if (v.currentTime <= maxT.current + 1.5) maxT.current = Math.max(maxT.current, v.currentTime); if (v.currentTime > 0) catat(v.currentTime); }} onSeeking={guard ? (e) => { const v = e.currentTarget; if (v.currentTime > maxT.current + 1) v.currentTime = maxT.current; } : undefined} onRateChange={(e) => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }} className="h-full w-full" />}
        {kind === "embed" && <iframe src={url} title={title} allow="autoplay; fullscreen" allowFullScreen className="h-full w-full border-0" />}
        {putus && (
          <div className="absolute inset-0 grid place-items-center bg-slate-900/85 p-4 text-center text-white">
            <div>
              <p className="text-sm">{t("video.disconnected")}</p>
              <button type="button" onClick={() => { setPutus(false); video.current?.load(); video.current?.play().catch(() => {}); }} className="mt-3 h-10 rounded-full bg-white px-5 text-sm font-semibold text-[#2A5AAA]">{t("video.resume")}</button>
            </div>
          </div>
        )}
      </div>
      {!replay && !polos && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {kind === "embed" ? t("video.embedHint") : guard ? t("video.noSkipHint") : t("video.autoHint")}
        </p>
        {(kind === "embed" || ended) && (
          <button type="button" onClick={done} disabled={pending || (ended && kind !== "embed")}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60">
            <CheckCircle2 className="h-4 w-4" /> {pending ? tc("saving") : kind === "embed" ? t("video.doneWatching") : t("video.done")}
          </button>
        )}
      </div>}
    </div>
  );
}
