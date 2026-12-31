"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckCircle2, Maximize, Minimize, Pause, Play, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { markVideoDone } from "./actions";

type Props = { videoId: number; kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string; title: string; replay?: boolean; noSkip?: boolean; onComplete?: () => Promise<unknown>;
  /** Simpan posisi tonton ke akun: v = video sambutan, m = materi. */ simpan?: { v?: number; m?: number };
  /** Lanjutkan dari detik ini. */ mulai?: number; autoPlay?: boolean;
  /** Tulisan di bawah tombol putar sebelum video dimulai, mis. "Lanjutkan dari 0:14". */ label?: string;
  /** Tanpa petunjuk & tombol di bawah video (halaman menyediakannya sendiri). */ polos?: boolean };

type YTPlayer = {
  destroy?: () => void; getCurrentTime?: () => number; getDuration?: () => number; seekTo?: (t: number, a: boolean) => void;
  playVideo?: () => void; pauseVideo?: () => void; setPlaybackRate?: (r: number) => void;
};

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

const jam = (d: number) => { const s = Math.max(0, Math.floor(d)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/**
 * Pemutar video SM-Class. YouTube diputar tanpa kontrol bawaannya: iframe tertutup lapisan kontrol sendiri,
 * jadi judul, nama channel, dan tautan ke YouTube tidak bisa diklik. Yang tersedia hanya putar/jeda, layar penuh,
 * dan bilah waktu. Kecepatan dikunci 1x; bila `noSkip`, member tidak bisa melompat melewati bagian yang belum ditonton.
 * Video belum dimuat sebelum tombol putar ditekan; sebelum itu tampil thumbnail.
 */
export function VideoPlayer({ videoId, kind, url, youtubeId, title, replay, noSkip, onComplete, simpan, mulai = 0, autoPlay, label, polos }: Props) {
  const t = useTranslations("tools");
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [ended, setEnded] = useState(false);
  const [dimulai, setDimulai] = useState(!!autoPlay); // video sudah dimuat
  const [main, setMain] = useState(false); // sedang diputar
  const [habis, setHabis] = useState(false); // sampai di akhir video (layar akhir)
  const [pos, setPos] = useState(mulai);
  const [durasi, setDurasi] = useState(0);
  const [penuh, setPenuh] = useState(false);
  const [asli, setAsli] = useState(false); // layar penuh lewat Fullscreen API (bukan CSS)
  const [putus, setPutus] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const id = useId().replace(/:/g, "");
  const [bebas, setBebas] = useState(!noSkip || !!replay); // boleh melompat maju (sudah pernah selesai)
  const bebasRef = useRef(bebas);
  bebasRef.current = bebas;
  const maxT = useRef(mulai);
  const kini = useRef(mulai); // detik terakhir yang diputar
  const terkirim = useRef(mulai);

  /** Kirim posisi tonton: tiap 10 detik, saat dijeda, dan saat halaman ditinggalkan. Gagal kirim dicoba lagi berikutnya. */
  const kirim = () => {
    if (!simpan || replay || Math.abs(kini.current - terkirim.current) < 1) return;
    const s = Math.floor(kini.current), body = JSON.stringify({ ...simpan, s });
    fetch("/api/member/posisi-video", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).then((r) => { if (r.ok) terkirim.current = s; }).catch(() => {});
  };
  const catat = (d: number) => {
    if (d <= maxT.current + 2) maxT.current = Math.max(maxT.current, d);
    kini.current = bebasRef.current ? d : Math.min(d, maxT.current);
    setPos(d);
    if (Math.abs(kini.current - terkirim.current) >= 10) kirim();
  };
  useEffect(() => {
    const pergi = () => { if (document.visibilityState === "hidden") kirim(); };
    document.addEventListener("visibilitychange", pergi);
    window.addEventListener("pagehide", kirim);
    return () => { document.removeEventListener("visibilitychange", pergi); window.removeEventListener("pagehide", kirim); kirim(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selesai = () => {
    setMain(false); setHabis(true); setBebas(true);
    if (replay || ended) return; // tonton ulang: progres tidak diubah
    setEnded(true);
    start(async () => { await (onComplete ? onComplete() : markVideoDone(videoId)); });
  };

  // YouTube: dibuat setelah tombol putar ditekan.
  useEffect(() => {
    if (kind !== "youtube" || !youtubeId || !dimulai || !holder.current) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    loadYT().then(() => {
      if (cancelled || !holder.current) return;
      const el = document.createElement("div");
      el.id = `yt-${id}`;
      holder.current.innerHTML = "";
      holder.current.appendChild(el);
      const YT = (window as unknown as { YT: { Player: new (id: string, o: unknown) => YTPlayer } }).YT;
      yt.current = new YT.Player(el.id, {
        videoId: youtubeId, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
        playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, playsinline: 1, start: Math.floor(mulai), autoplay: 1 },
        events: {
          onReady: (e: { target: YTPlayer }) => { setDurasi(e.target.getDuration?.() ?? 0); e.target.playVideo?.(); },
          onStateChange: (e: { data: number; target: YTPlayer }) => {
            if (e.data === 1) { setMain(true); setHabis(false); setDurasi(e.target.getDuration?.() ?? 0); }
            if (e.data === 2) { setMain(false); kirim(); }
            if (e.data === 0) selesai();
          },
          // Kecepatan putar dikunci 1x: setiap ada perubahan langsung dikembalikan.
          onPlaybackRateChange: (e: { data: number; target: YTPlayer }) => { if (e.data !== 1) e.target.setPlaybackRate?.(1); },
        },
      });
      timer = setInterval(() => {
        const d = yt.current?.getCurrentTime?.();
        if (typeof d !== "number") return;
        if (!bebasRef.current && d > maxT.current + 2) { yt.current?.seekTo?.(maxT.current, true); return; }
        if (d > 0) catat(d);
      }, 500);
    });
    return () => { cancelled = true; if (timer) clearInterval(timer); yt.current?.destroy?.(); yt.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, youtubeId, id, dimulai]);
  // Layar penuh: elemen pembungkus (supaya kontrol sendiri tetap tampil). Tanpa Fullscreen API (iPhone) dipakai layar penuh CSS.
  useEffect(() => {
    const ubah = () => { const ya = document.fullscreenElement === box.current; setPenuh(ya); setAsli(ya); };
    document.addEventListener("fullscreenchange", ubah);
    return () => document.removeEventListener("fullscreenchange", ubah);
  }, []);
  useEffect(() => {
    if (!penuh || asli) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [penuh, asli]);
  const layarPenuh = () => {
    const el = box.current;
    if (!el) return;
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    if (penuh) { setPenuh(false); return; }
    if (!el.requestFullscreen) { setPenuh(true); return; }
    // Bila browser diam saja (tidak masuk layar penuh dan tidak menolak), pakai layar penuh CSS.
    const cadangan = setTimeout(() => { if (!document.fullscreenElement) setPenuh(true); }, 600);
    el.requestFullscreen()
      .then(() => { clearTimeout(cadangan); (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape").catch(() => {}); })
      .catch(() => { clearTimeout(cadangan); setPenuh(true); });
  };

  const putar = () => {
    if (!dimulai) { setDimulai(true); if (kind === "file") video.current?.play().catch(() => {}); return; }
    if (habis) { lompat(0); setHabis(false); }
    if (kind === "youtube") yt.current?.playVideo?.(); else video.current?.play().catch(() => {});
  };
  const jeda = () => { if (kind === "youtube") yt.current?.pauseVideo?.(); else video.current?.pause(); };
  const lompat = (d: number) => {
    const ke = bebas ? d : Math.min(d, maxT.current);
    if (kind === "youtube") yt.current?.seekTo?.(ke, true); else if (video.current) video.current.currentTime = ke;
    setPos(ke);
  };

  const thumb = kind === "youtube" && youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null;
  const pct = durasi ? Math.min(100, (pos / durasi) * 100) : 0;
  const ditonton = durasi ? Math.min(100, ((bebas ? durasi : maxT.current) / durasi) * 100) : 0;

  if (kind === "embed") {
    return (
      <div>
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
          <iframe src={url} title={title} allow="autoplay; fullscreen" allowFullScreen className="h-full w-full border-0" />
        </div>
        {!replay && !polos && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">{t("video.embedHint")}</p>
          <button type="button" onClick={selesai} disabled={pending || ended} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60">
            <CheckCircle2 className="h-4 w-4" /> {pending ? tc("saving") : t("video.doneWatching")}
          </button>
        </div>}
      </div>
    );
  }

  return (
    <div>
      <div ref={box} className={cn("w-full select-none overflow-hidden bg-black", penuh ? cn("flex items-center justify-center", asli ? "h-full" : "fixed inset-0 z-[120]") : "rounded-2xl")}>
      {/* Panggung selalu 16:9, juga saat layar penuh, supaya pemotongan bilah YouTube di bawah tetap pas. */}
      <div className="group relative aspect-video w-full overflow-hidden" style={penuh ? { maxWidth: "calc(100dvh * 16 / 9)" } : undefined}>
        {/* Bingkai YouTube dibuat 72px lebih tinggi di atas & bawah: video tetap mengisi panggung, sedangkan bilah
            judul + nama channel (atas) dan logo YouTube (bawah) berada di area hitam yang terpotong. */}
        {kind === "youtube" && <div ref={holder} aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-[72px] -top-[72px] [&_iframe]:h-full [&_iframe]:w-full" />}
        {kind === "file" && <video ref={video} src={url} preload="metadata" playsInline autoPlay={dimulai} disablePictureInPicture disableRemotePlayback controlsList="nodownload noplaybackrate nofullscreen"
          onLoadedMetadata={(e) => { const v = e.currentTarget, s = kini.current; setDurasi(v.duration); v.currentTime = s > 0 && s < v.duration - 1 ? s : 0.1; }}
          onPlay={() => { if (!dimulai) setDimulai(true); setMain(true); setHabis(false); }} onPause={() => { setMain(false); kirim(); }} onEnded={selesai}
          onError={() => { if (dimulai) setPutus(true); }} onPlaying={() => setPutus(false)}
          onTimeUpdate={(e) => { const v = e.currentTarget; if (!v.seeking && v.currentTime > 0) catat(v.currentTime); }}
          onSeeking={(e) => { const v = e.currentTarget; if (!bebasRef.current && v.currentTime > maxT.current + 1) v.currentTime = maxT.current; }}
          onRateChange={(e) => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }}
          className="absolute inset-0 h-full w-full object-contain" />}

        {/* Lapisan klik: menutup iframe sehingga tautan YouTube tidak bisa disentuh. Klik = putar/jeda. */}
        <button type="button" aria-label={main ? t("video.pause") : t("video.play")} onClick={main ? jeda : putar} className="absolute inset-0 z-10 cursor-pointer" />

        {/* Sebelum diputar, saat dijeda, dan di akhir: thumbnail + tombol putar (menutup layar jeda / video terkait YouTube). */}
        {!main && (
          <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center text-white">
            {/* YouTube saat berhenti menampilkan judul, channel, dan video lain: ditutup penuh dengan thumbnail. */}
            {kind === "youtube" && (thumb
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={thumb} alt="" className={cn("absolute inset-0 h-full w-full", "object-cover")} />
              : <span className="absolute inset-0 bg-[#173A5E]" />)}
            {(kind === "file" || dimulai) && <span className="absolute inset-0 bg-black/30" />}
            <span className="relative flex flex-col items-center gap-2.5 px-4 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-white/95 text-[#1789D1] shadow-lg">{habis ? <RotateCcw className="h-6 w-6" strokeWidth={2} /> : <Play className="ml-0.5 h-6 w-6" strokeWidth={2} fill="currentColor" />}</span>
              {(habis || (!dimulai && label)) && <span className="rounded-full bg-black/45 px-3 py-1 text-[12px] font-medium">{habis ? t("video.replay") : label}</span>}
            </span>
          </div>
        )}

        {/* Bilah kontrol: putar/jeda, waktu, posisi, layar penuh. */}
        {dimulai && (
          <div className={cn("absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-1.5 pt-6 text-white transition-opacity", main ? "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100" : "opacity-100")}>
            <div className="relative mx-1 h-1.5 cursor-pointer rounded-full bg-white/25"
              onClick={(e) => { if (!durasi) return; const r = e.currentTarget.getBoundingClientRect(); lompat(((e.clientX - r.left) / r.width) * durasi); }}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${ditonton}%` }} />
              <span className="absolute inset-y-0 left-0 rounded-full bg-[#38B6FF]" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 flex items-center gap-1">
              <button type="button" onClick={main ? jeda : putar} aria-label={main ? t("video.pause") : t("video.play")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
                {main ? <Pause className="h-[18px] w-[18px]" fill="currentColor" /> : <Play className="h-[18px] w-[18px]" fill="currentColor" />}
              </button>
              <span className="text-[12px] tabular-nums text-white/90">{jam(pos)}{durasi ? ` / ${jam(durasi)}` : ""}</span>
              <button type="button" onClick={layarPenuh} aria-label={penuh ? t("video.exitFullscreen") : t("video.fullscreen")} className="ml-auto grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
                {penuh ? <Minimize className="h-[18px] w-[18px]" /> : <Maximize className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
        )}

        {putus && (
          <div className="absolute inset-0 z-40 grid place-items-center bg-slate-900/85 p-4 text-center text-white">
            <div>
              <p className="text-sm">{t("video.disconnected")}</p>
              <button type="button" onClick={() => { setPutus(false); video.current?.load(); video.current?.play().catch(() => {}); }} className="mt-3 h-10 rounded-full bg-white px-5 text-sm font-semibold text-[#2A5AAA]">{t("video.resume")}</button>
            </div>
          </div>
        )}
      </div>
      </div>
      {!replay && !polos && <p className="mt-2.5 text-xs text-slate-500">{noSkip ? t("video.noSkipHint") : t("video.autoHint")}</p>}
    </div>
  );
}
