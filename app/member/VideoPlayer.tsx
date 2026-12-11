"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { markVideoDone } from "./actions";

type Props = { videoId: number; kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string; title: string; replay?: boolean; noSkip?: boolean; onComplete?: () => Promise<unknown> };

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

export function VideoPlayer({ videoId, kind, url, youtubeId, title, replay, noSkip, onComplete }: Props) {
  const [pending, start] = useTransition();
  const [ended, setEnded] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const guard = !!noSkip && !replay; // wajib tonton penuh: dilarang melompat maju
  const maxT = useRef(0);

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
        playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onStateChange: (e: { data: number }) => { if (e.data === 0) done(); },
          // Kecepatan putar dikunci 1x: setiap ada perubahan langsung dikembalikan.
          onPlaybackRateChange: (e: { data: number; target: { setPlaybackRate: (r: number) => void } }) => { if (e.data !== 1) e.target.setPlaybackRate(1); },
        },
      });
      if (guard) {
        timer = setInterval(() => {
          const t = player?.getCurrentTime?.();
          if (typeof t !== "number") return;
          if (t > maxT.current + 2) player?.seekTo?.(maxT.current, true);
          else maxT.current = Math.max(maxT.current, t);
        }, 500);
      }
    });
    return () => { cancelled = true; if (timer) clearInterval(timer); player?.destroy?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, youtubeId, id]);

  return (
    <div>
      <div className="aspect-video w-full overflow-hidden rounded-md bg-black">
        {kind === "youtube" && <div ref={holder} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />}
        {kind === "file" && <video src={url} controls controlsList="nodownload noplaybackrate" disablePictureInPicture onEnded={done} onTimeUpdate={guard ? (e) => { const v = e.currentTarget; if (!v.seeking && v.currentTime <= maxT.current + 1.5) maxT.current = Math.max(maxT.current, v.currentTime); } : undefined} onSeeking={guard ? (e) => { const v = e.currentTarget; if (v.currentTime > maxT.current + 1) v.currentTime = maxT.current; } : undefined} onRateChange={(e) => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }} className="h-full w-full" />}
        {kind === "embed" && <iframe src={url} title={title} allow="autoplay; fullscreen" allowFullScreen className="h-full w-full border-0" />}
      </div>
      {!replay && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {kind === "embed" ? "Setelah selesai menonton, tekan tombol di samping untuk lanjut." : guard ? "Wajib ditonton sampai selesai (tidak bisa dilewati). Video berikutnya terbuka setelah ini selesai." : "Tonton sampai habis, video berikutnya akan terbuka otomatis."}
        </p>
        {(kind === "embed" || ended) && (
          <button type="button" onClick={done} disabled={pending || (ended && kind !== "embed")}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60">
            <CheckCircle2 className="h-4 w-4" /> {pending ? "Menyimpan..." : kind === "embed" ? "Saya sudah selesai menonton" : "Selesai"}
          </button>
        )}
      </div>}
    </div>
  );
}
