"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowUp, BookOpenText, CalendarDays, Download, ImagePlus, LayoutTemplate, Loader2, Megaphone, MessageSquarePlus, Paperclip, PencilLine, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { ActionButton, ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { REVISI_CEPAT, TEMPLATE_PROMPT } from "@/lib/poster-prompt-templates";
import { hapusChatPoster, hapusPosterAi, jadikanGambarEvent, kirimPesanPoster, simpanKeAmunisi } from "./actions";

export type EventOpsi = { id: number; name: string; teks: string };
export type Pesan = {
  id: number; pesan: string; size: string; quality: string; jumlah: number; adminName: string;
  status: string; error: string | null; hasil: string[]; lampiran: string[]; basis: string | null; waktu: string; detik: number | null;
};
type Desain = { file: string; src: string };
type Targets = { products: { id: number; name: string }[]; events: { id: number; name: string }[] };
type ChatItem = { id: number; judul: string; waktu: string; jumlah: number; adminName: string };

const MAKS_LAMPIRAN = 6;

/** Muat ulang data tiap 4 detik selama masih ada poster yang diproses. */
export function AutoRefresh({ aktif }: { aktif: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!aktif) return;
    const t = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(t);
  }, [aktif, router]);
  return null;
}


export function ChatPoster(p: {
  chats: ChatItem[]; chat: { id: number; judul: string; desain: Desain | null } | null; pesan: Pesan[];
  ukuran: [string, string][]; kualitas: [string, string][]; events: EventOpsi[]; desain: Desain[];
  sisa: number; limit: number; bisa: boolean; targets: Targets; izin: { hapus: boolean; amunisi: boolean; event: boolean };
}) {
  const bawah = useRef<HTMLDivElement>(null);
  // Gambar terakhir yang berhasil = basis default (pesan berikutnya merevisi gambar ini, seperti chat GPT).
  const terakhir = useMemo(() => [...p.pesan].reverse().find((m) => m.status === "SELESAI" && m.hasil.length)?.hasil[0] ?? null, [p.pesan]);
  const [basis, setBasis] = useState<string | null>(terakhir);
  useEffect(() => setBasis(terakhir), [terakhir]);
  useEffect(() => { bawah.current?.scrollIntoView({ block: "end" }); }, [p.pesan.length, p.chat?.id]);

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      {/* Riwayat percakapan */}
      <aside className="rounded-md border border-white/80 bg-white/85 p-2 shadow-card lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)] lg:overflow-y-auto">
        <Link href="/admin/poster-ai" className="mb-2 flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700">
          <MessageSquarePlus className="h-4 w-4" /> Chat baru
        </Link>
        {p.chats.length === 0 && <p className="px-2 py-3 text-xs text-slate-400">Belum ada percakapan.</p>}
        <ul className="space-y-0.5">
          {p.chats.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/poster-ai?chat=${c.id}`} className={`block rounded-md px-3 py-2 text-sm ${p.chat?.id === c.id ? "bg-brand-50 font-semibold text-brand-600" : "text-slate-700 hover:bg-slate-50"}`}>
                <span className="line-clamp-2">{c.judul}</span>
                <span className="mt-0.5 block text-[10.5px] font-normal text-slate-400">{c.waktu} · {c.jumlah} pesan</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      {/* Percakapan */}
      <section className="flex min-h-[calc(100vh-7rem)] flex-col rounded-md border border-white/80 bg-white/85 shadow-card">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <p className="min-w-0 truncate text-sm font-semibold text-slate-800">{p.chat ? p.chat.judul : "Percakapan baru"}</p>
          {p.chat && p.izin.hapus && (
            <ActionButton action={hapusChatPoster} fields={{ id: p.chat.id }} label={<><Trash2 className="h-3.5 w-3.5" /> Hapus chat</>} variant="ghost" confirm="Hapus percakapan ini beserta semua gambarnya?" />
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
          {p.pesan.length === 0 && (
            <div className="mx-auto max-w-xl py-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600"><Sparkles className="h-6 w-6" /></span>
              <h2 className="mt-3 text-lg font-bold text-slate-900">Mau bikin poster apa hari ini?</h2>
              <p className="mt-1 text-sm text-slate-500">Tulis kebutuhan poster dalam satu pesan, atau mulai dari template di bawah lalu ganti bagian <b>[DALAM KURUNG]</b>. Lampirkan logo, foto pembicara, atau contoh desain dengan 📎, tempel (Ctrl+V), atau seret gambar ke kotak pesan. Setelah jadi, ketik revisinya — AI mengedit gambar terakhir.</p>
              <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
                {TEMPLATE_PROMPT.map((t) => (
                  <button key={t.judul} type="button" onClick={() => window.dispatchEvent(new CustomEvent("poster-ai:isi", { detail: t.teks }))}
                    className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 hover:border-brand-500 hover:bg-brand-50/40">
                    <span className="text-lg leading-none">{t.ikon}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-800">{t.judul}</span>
                      <span className="block text-[11px] text-slate-400">{t.kategori}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {p.chat?.desain && p.pesan.length > 0 && (
            <p className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.chat.desain.src} alt="" className="h-8 w-7 rounded object-cover" /> Mengikuti desain referensi {p.chat.desain.file}
            </p>
          )}

          {p.pesan.map((m) => (
            <div key={m.id} className="space-y-3">
              {/* Pesan admin */}
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-white">
                  {m.basis && (
                    <span className="mb-1.5 flex items-center gap-1.5 text-[11px] text-white/80">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.basis} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/40" /> Revisi gambar ini
                    </span>
                  )}
                  <p className="whitespace-pre-line">{m.pesan}</p>
                  {m.lampiran.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {m.lampiran.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="h-14 w-14 rounded-md bg-white object-contain ring-1 ring-white/40" /></a>)}
                    </div>
                  )}
                  <p className="mt-1 text-right text-[10px] text-white/60">{m.waktu} · {m.size} · {m.quality} · {m.jumlah} gambar</p>
                </div>
              </div>

              {/* Balasan AI */}
              <div className="flex gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Sparkles className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  {m.status === "PROSES" && (
                    <div className={`grid gap-3 ${m.jumlah > 1 ? "sm:grid-cols-2" : "max-w-sm"}`}>
                      {Array.from({ length: m.jumlah }).map((_, i) => (
                        <div key={i} className="grid aspect-[2/3] max-h-[380px] place-items-center rounded-md bg-gradient-to-br from-slate-100 to-slate-50">
                          <span className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Sedang dibuat…</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {m.status === "GAGAL" && (
                    <p className="flex items-start gap-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Gagal: {m.error ?? "kesalahan tidak diketahui"}</p>
                  )}
                  {m.status === "SELESAI" && (
                    <div className={`grid gap-3 ${m.hasil.length > 1 ? "sm:grid-cols-2" : "max-w-md"}`}>
                      {m.hasil.map((url, i) => (
                        <div key={url} className={`overflow-hidden rounded-md border-2 bg-slate-50 ${basis === url ? "border-brand-500" : "border-slate-200"}`}>
                          <a href={url} target="_blank" rel="noopener noreferrer" title="Buka ukuran penuh">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={`Hasil ${i + 1}`} className="max-h-[560px] w-full object-contain" />
                          </a>
                          <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white p-2">
                            <button type="button" onClick={() => setBasis(url)} disabled={basis === url}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-500 px-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 disabled:border-transparent disabled:bg-brand-50">
                              <PencilLine className="h-3.5 w-3.5" /> {basis === url ? "Sedang direvisi" : "Revisi gambar ini"}
                            </button>
                            <a href={url} download className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /> Unduh</a>
                            {p.izin.amunisi && <SimpanAmunisi id={m.id} url={url} targets={p.targets} />}
                            {p.izin.event && p.targets.events.length > 0 && <JadikanEvent id={m.id} url={url} events={p.targets.events} />}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-1 flex items-center gap-2 text-[10.5px] text-slate-400">
                    {m.detik != null && <span>{m.detik} detik</span>}
                    {p.izin.hapus && m.status !== "PROSES" && (
                      <ActionButton action={hapusPosterAi} fields={{ id: m.id }} label="Hapus pesan" variant="ghost" confirm="Hapus pesan ini beserta gambarnya?" className="!h-6 !px-2 !text-[10.5px]" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          <div ref={bawah} />
        </div>

        <Composer {...p} basis={basis} setBasis={setBasis} />
      </section>
    </div>
  );
}

function Composer(p: {
  chat: { id: number } | null; pesan: Pesan[]; ukuran: [string, string][]; kualitas: [string, string][]; events: EventOpsi[]; desain: Desain[];
  sisa: number; limit: number; bisa: boolean; basis: string | null; setBasis: (u: string | null) => void;
}) {
  const [teks, setTeks] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [desain, setDesain] = useState("");
  const [pilihDesain, setPilihDesain] = useState(false);
  const [bukaTemplate, setBukaTemplate] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [pilihPlaceholder, setPilihPlaceholder] = useState(0);
  // Setelah template disisipkan: fokus & blok [BAGIAN PERTAMA] agar langsung bisa diketik ulang.
  useEffect(() => {
    if (!pilihPlaceholder || !textRef.current) return;
    const el = textRef.current;
    const i = el.value.indexOf("[");
    const j = i >= 0 ? el.value.indexOf("]", i) : -1;
    el.focus();
    if (i >= 0 && j > i) el.setSelectionRange(i, j + 1);
    el.scrollTop = 0;
  }, [pilihPlaceholder]);
  const pakaiTeks = (t: string, tambah = false) => {
    setTeks((old) => (tambah && old.trim() ? `${old.trimEnd()}\n${t}` : t));
    setBukaTemplate(false);
    setPilihPlaceholder((n) => n + 1);
  };
  const [seret, setSeret] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formWrap = useRef<HTMLDivElement>(null);
  const previews = useMemo(() => files.map((f) => ({ f, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((x) => URL.revokeObjectURL(x.url)), [previews]);
  useEffect(() => {
    const isi = (e: Event) => pakaiTeks((e as CustomEvent<string>).detail);
    window.addEventListener("poster-ai:isi", isi);
    return () => window.removeEventListener("poster-ai:isi", isi);
  }, []);

  // Sinkronkan daftar file ke <input type=file> agar ikut terkirim di FormData.
  useEffect(() => {
    if (!inputRef.current) return;
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    inputRef.current.files = dt.files;
  }, [files]);

  function tambah(list: FileList | File[] | null) {
    const baru = Array.from(list ?? []).filter((f) => /^image\/(png|jpe?g|webp)$/.test(f.type));
    if (!baru.length) return;
    setFiles((old) => {
      const gabung = [...old, ...baru];
      if (gabung.length > MAKS_LAMPIRAN) alert(`Maksimal ${MAKS_LAMPIRAN} gambar per pesan.`);
      return gabung.slice(0, MAKS_LAMPIRAN);
    });
  }
  const desainDipilih = p.desain.find((d) => d.file === desain) ?? null;
  const bolehDesain = !p.basis; // desain referensi hanya untuk membuat poster baru (bukan revisi)

  return (
    <div ref={formWrap} className="sticky bottom-0 border-t border-slate-100 bg-white/95 p-3 backdrop-blur">
      <ActionForm action={kirimPesanPoster} onSuccess={() => { setTeks(""); setFiles([]); setDesain(""); }} className="space-y-2">
        {p.chat && <input type="hidden" name="chatId" value={p.chat.id} />}
        <input type="hidden" name="basis" value={p.basis ?? ""} />
        <input type="hidden" name="desain" value={bolehDesain ? desain : ""} />
        <input ref={inputRef} type="file" name="lampiran" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { tambah(e.target.files); e.target.value = ""; }} />

        {/* Konteks pesan: gambar yang direvisi / desain referensi / lampiran */}
        {(p.basis || (bolehDesain && desainDipilih) || files.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {p.basis && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-1 pr-2 text-xs font-semibold text-brand-600">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.basis} alt="" className="h-6 w-6 rounded-full object-cover" /> Merevisi gambar terpilih
                <button type="button" onClick={() => p.setBasis(null)} aria-label="Buat poster baru (tanpa merevisi)" title="Buat poster baru (tanpa merevisi)" className="ml-0.5 rounded-full p-0.5 hover:bg-brand-100"><X className="h-3 w-3" /></button>
              </span>
            )}
            {bolehDesain && desainDipilih && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 py-1 pl-1 pr-2 text-xs font-semibold text-amber-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={desainDipilih.src} alt="" className="h-6 w-5 rounded object-cover" /> Ikuti desain referensi
                <button type="button" onClick={() => setDesain("")} aria-label="Tanpa desain referensi" className="ml-0.5 rounded-full p-0.5 hover:bg-amber-100"><X className="h-3 w-3" /></button>
              </span>
            )}
            {previews.map((x, i) => (
              <span key={x.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.url} alt={x.f.name} title={x.f.name} className="h-12 w-12 rounded-md border border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0_25%,#fff_0_50%)] bg-[length:10px_10px] object-contain" />
                <button type="button" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label="Hapus lampiran" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-slate-800 text-white"><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}

        {/* Template prompt */}
        {bukaTemplate && (
          <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200 bg-white p-2">
            <p className="mb-2 px-1 text-xs font-semibold text-slate-600">Template prompt <span className="font-normal text-slate-400">— pilih, lalu ganti bagian [DALAM KURUNG]</span></p>
            {[...new Set(TEMPLATE_PROMPT.map((t) => t.kategori))].map((k) => (
              <div key={k} className="mb-2">
                <p className="px-1 pb-1 text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">{k}</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {TEMPLATE_PROMPT.filter((t) => t.kategori === k).map((t) => (
                    <button key={t.judul} type="button" onClick={() => pakaiTeks(t.teks)} title={t.teks}
                      className="flex items-center gap-2 rounded-md border border-slate-200 px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:border-brand-500 hover:text-brand-600">
                      <span className="text-base leading-none">{t.ikon}</span> {t.judul}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Revisi cepat (saat merevisi gambar) */}
        {p.basis && !bukaTemplate && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {REVISI_CEPAT.map((r) => (
              <button key={r} type="button" onClick={() => pakaiTeks(r, true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-brand-500 hover:text-brand-600">
                <Wand2 className="h-3 w-3" /> {r}
              </button>
            ))}
          </div>
        )}

        {/* Pilih desain referensi */}
        {pilihDesain && bolehDesain && (
          <div className="rounded-md border border-slate-200 bg-white p-2">
            <p className="mb-2 text-xs font-semibold text-slate-600">Pilih desain referensi <span className="font-normal text-slate-400">— layout, warna & gaya poster mengikuti desain ini (folder public/refrensi design ai/)</span></p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {p.desain.map((d) => (
                <button key={d.file} type="button" title={d.file} onClick={() => { setDesain(d.file); setPilihDesain(false); }}
                  className={`overflow-hidden rounded-md border-2 ${desain === d.file ? "border-brand-500" : "border-slate-200 hover:border-slate-300"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.src} alt={d.file} className="aspect-[4/5] w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className={`rounded-2xl border bg-white px-3 py-2 transition ${seret ? "border-brand-500 ring-2 ring-brand-500/20" : "border-slate-300 focus-within:border-brand-500"}`}
          onDragOver={(e) => { e.preventDefault(); setSeret(true); }}
          onDragLeave={() => setSeret(false)}
          onDrop={(e) => { e.preventDefault(); setSeret(false); tambah(e.dataTransfer.files); }}
        >
          <textarea
            ref={textRef}
            name="pesan" value={teks} onChange={(e) => setTeks(e.target.value)} rows={2} maxLength={4000}
            placeholder={p.basis ? 'Tulis revisi, mis. "judulnya lebih besar, ganti tanggal jadi 29 Desember, logo di kanan atas"' : "Jelaskan poster yang ingin dibuat… (Enter kirim, Shift+Enter baris baru)"}
            onPaste={(e) => { const imgs = Array.from(e.clipboardData.files); if (imgs.length) { e.preventDefault(); tambah(imgs); } }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
            className="max-h-60 min-h-[52px] w-full resize-y border-0 bg-transparent p-0 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
          />
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => inputRef.current?.click()} title="Lampirkan gambar (logo, foto, contoh desain)" className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
              <Paperclip className="h-4 w-4" /> Gambar
            </button>
            <button type="button" onClick={() => setBukaTemplate((v) => !v)} className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium hover:bg-slate-100 ${bukaTemplate ? "text-brand-600" : "text-slate-600"}`}>
              <BookOpenText className="h-4 w-4" /> Template
            </button>
            {bolehDesain && p.desain.length > 0 && (
              <button type="button" onClick={() => setPilihDesain((v) => !v)} className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium hover:bg-slate-100 ${desain ? "text-amber-700" : "text-slate-600"}`}>
                <LayoutTemplate className="h-4 w-4" /> Desain referensi
              </button>
            )}
            {p.events.length > 0 && (
              <select defaultValue="" aria-label="Sisipkan data event"
                onChange={(e) => { const ev = p.events.find((x) => String(x.id) === e.target.value); if (ev) setTeks((t) => `${t.trimEnd()}${t.trim() ? "\n\n" : ""}Data event (tulis persis):\n${ev.teks}`); e.target.value = ""; }}
                className="h-8 max-w-[150px] rounded-full border-0 bg-transparent px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 focus:ring-0">
                <option value="">+ Data event</option>
                {p.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            )}
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              <select name="size" defaultValue="1024x1536" aria-label="Ukuran" className="h-8 rounded-full border border-slate-200 bg-white px-2 text-xs text-slate-600">
                {p.ukuran.map(([k, v]) => <option key={k} value={k}>{v.split(" — ")[0]}</option>)}
              </select>
              <select name="quality" defaultValue="high" aria-label="Kualitas" className="h-8 rounded-full border border-slate-200 bg-white px-2 text-xs text-slate-600">
                {p.kualitas.map(([k, v]) => <option key={k} value={k}>{v.split(" (")[0]}</option>)}
              </select>
              <select name="jumlah" defaultValue={p.basis ? "1" : "2"} key={p.basis ? "r" : "n"} aria-label="Jumlah variasi" className="h-8 rounded-full border border-slate-200 bg-white px-2 text-xs text-slate-600">
                {[1, 2, 3, 4].map((n) => <option key={n} value={n} disabled={n > p.sisa}>{n} gambar</option>)}
              </select>
              <SubmitButton size="sm" className="!h-9 !w-9 !rounded-full !p-0" disabled={!p.bisa || p.sisa === 0 || teks.trim().length < 3}>
                <ArrowUp className="h-4 w-4" />
              </SubmitButton>
            </span>
          </div>
        </div>
        <p className="text-center text-[10.5px] text-slate-400">
          Sisa kuota hari ini {p.sisa}/{p.limit} gambar · Proses 20–120 detik · AI bisa keliru menulis teks — periksa ejaan, tanggal & harga.
          {seret && " Lepaskan untuk melampirkan."}
        </p>
      </ActionForm>
    </div>
  );
}

function SimpanAmunisi({ id, url, targets }: { id: number; url: string; targets: Targets }) {
  return (
    <Modal
      title="Simpan ke Amunisi Promosi"
      trigger={(open) => <button type="button" onClick={open} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-700"><Megaphone className="h-3.5 w-3.5" /> Amunisi Promosi</button>}
    >
      {(close) => (
        <ActionForm action={simpanKeAmunisi} onSuccess={close} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="url" value={url} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="mx-auto h-40 rounded-md border border-slate-200 object-contain" />
          <Field label="Judul" required><Input name="title" required maxLength={150} placeholder="Poster seminar Bandung" /></Field>
          <Field label="Untuk" hint="Di sisi member, materi dikelompokkan per program/event.">
            <Select name="target" defaultValue="">
              <option value="">Umum (semua program &amp; event)</option>
              {targets.products.length > 0 && <optgroup label="Program">{targets.products.map((x) => <option key={x.id} value={`P:${x.id}`}>{x.name}</option>)}</optgroup>}
              {targets.events.length > 0 && <optgroup label="Event">{targets.events.map((x) => <option key={x.id} value={`E:${x.id}`}>{x.name}</option>)}</optgroup>}
            </Select>
          </Field>
          <Field label="Caption (siap salin)"><Textarea name="caption" maxLength={5000} className="min-h-[100px]" /></Field>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 rounded border-slate-300" /> Tampilkan ke member
          </label>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

function JadikanEvent({ id, url, events }: { id: number; url: string; events: { id: number; name: string }[] }) {
  return (
    <Modal
      title="Jadikan gambar event"
      trigger={(open) => <button type="button" onClick={open} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><CalendarDays className="h-3.5 w-3.5" /> Event</button>}
    >
      {(close) => (
        <ActionForm action={jadikanGambarEvent} onSuccess={close} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="url" value={url} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="mx-auto h-40 rounded-md border border-slate-200 object-contain" />
          <Field label="Event" required>
            <Select name="eventId" required defaultValue="">
              <option value="" disabled>Pilih event…</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          <Field label="Dipakai sebagai">
            <Select name="field" defaultValue="posterUrl">
              <option value="posterUrl">Poster (halaman pendaftaran/tiket)</option>
              <option value="bannerUrl">Banner (kartu event di dashboard &amp; daftar event)</option>
            </Select>
          </Field>
          <p className="text-xs text-slate-500">Gambar lama event akan diganti.</p>
          <div className="flex justify-end"><SubmitButton><ImagePlus className="h-4 w-4" /> Pasang</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
